const { FieldValue } = require('firebase-admin/firestore');
const { HttpsError } = require('firebase-functions/v2/https');
const { activeVehicle, inputId, inputObject, inputText, stableId, verifiedUid } = require('./model');

async function applyRateLimit(db, transaction, uid, action, maxPerMinute) {
  const ref = db.collection('limbaLimits').doc(stableId(action, uid));
  const limit = await transaction.get(ref);
  const minute = Math.floor(Date.now() / 60_000);
  const count = limit.get('minute') === minute ? limit.get('count') : 0;
  if (count >= maxPerMinute) {
    throw new HttpsError('resource-exhausted', 'Too many requests. Try again in a moment.');
  }
  transaction.set(ref, { minute, count: count + 1 });
}

function requireParticipant(snapshot, uid) {
  const thread = snapshot.data();
  if (!thread?.participants?.includes(uid) || (thread.buyerUid !== uid && thread.sellerUid !== uid)) {
    throw new HttpsError('permission-denied', 'This conversation is private.');
  }
  return thread;
}

function chatHandlers(db) {
  const threads = db.collection('chatThreads');
  async function checkRestriction(transaction, uid) {
    if ((await transaction.get(db.collection('accountRestrictions').doc(uid))).get('active') === true) {
      throw new HttpsError('permission-denied', 'Account actions are restricted.');
    }
  }

  async function startListingChat(request) {
    const buyerUid = verifiedUid(request);
    const listingId = inputId(inputObject(request.data).listingId, 'listing');
    const listingRef = db.collection('listings').doc(listingId);

    return db.runTransaction(async transaction => {
      await checkRestriction(transaction, buyerUid);
      const listing = (await transaction.get(listingRef)).data();
      if (!activeVehicle(listing) || typeof listing.uid !== 'string') {
        throw new HttpsError('not-found', 'This listing is unavailable.');
      }
      const sellerUid = listing.uid;
      if (buyerUid === sellerUid) {
        throw new HttpsError('failed-precondition', 'This is your listing.');
      }

      const threadId = stableId(listingId, buyerUid, sellerUid);
      const ref = threads.doc(threadId);
      if ((await transaction.get(ref)).exists) return { threadId };

      await applyRateLimit(db, transaction, buyerUid, 'startChat', 8);
      const now = FieldValue.serverTimestamp();
      transaction.create(ref, {
        listingId,
        listingTitle: listing.title,
        buyerUid,
        sellerUid,
        participants: [buyerUid, sellerUid],
        blockedBy: [],
        lastMessage: '',
        createdAt: now,
        updatedAt: now,
      });
      return { threadId };
    });
  }

  async function sendListingMessage(request) {
    const uid = verifiedUid(request);
    const data = inputObject(request.data);
    const threadId = inputId(data.threadId, 'conversation');
    const retryId = inputId(data.messageId, 'message ID');
    const body = inputText(data.text, 2000, 'message');
    const ref = threads.doc(threadId);
    const messageId = stableId(uid, retryId);
    const messageRef = ref.collection('messages').doc(messageId);

    return db.runTransaction(async transaction => {
      await checkRestriction(transaction, uid);
      const thread = requireParticipant(await transaction.get(ref), uid);
      const previous = await transaction.get(messageRef);
      if (previous.exists) {
        if (previous.get('text') !== body) {
          throw new HttpsError('already-exists', 'This message ID was already used.');
        }
        return { messageId };
      }
      if (thread.blockedBy.length > 0) {
        throw new HttpsError('failed-precondition', 'This conversation is blocked.');
      }
      const listing = (await transaction.get(db.collection('listings').doc(thread.listingId))).data();
      if (!activeVehicle(listing) || listing.uid !== thread.sellerUid) {
        throw new HttpsError('failed-precondition', 'This listing is unavailable.');
      }

      const sequence = (Number.isSafeInteger(thread.messageSequence) ? thread.messageSequence : 0) + 1;
      if (!Number.isSafeInteger(sequence)) throw new HttpsError('failed-precondition', 'Conversation limit reached.');
      const message = { text: body, senderUid: uid, sequence, createdAt: FieldValue.serverTimestamp() };
      const threadUpdate = { lastMessage: body, lastSenderUid: uid, messageSequence: sequence, updatedAt: FieldValue.serverTimestamp() };
      if (uid === thread.buyerUid && listing.sellerType === 'dealer' && !thread.firstBuyerMessageId) {
        const history = ref.collection('messages').where('senderUid', '==', uid).limit(1);
        const prior = thread.lastMessage ? (await transaction.get(history)).docs[0] : undefined;
        threadUpdate.firstBuyerMessageId = prior?.id ?? messageId;
        if (!prior) {
          const approval = await transaction.get(db.collection('dealerApplications').doc(thread.sellerUid));
          if (approval.get('status') === 'approved') message.dealerInquiry = true;
        }
      }
      await applyRateLimit(db, transaction, uid, 'sendMessage', 30);
      transaction.create(messageRef, message);
      transaction.update(ref, threadUpdate);
      return { messageId };
    });
  }

  // Acknowledges only an existing, received message in the caller's own thread.
  // Legacy messages have no sequence and intentionally do not imply a receipt.
  async function markListingChatRead(request) {
    const uid = verifiedUid(request);
    const data = inputObject(request.data);
    const ref = threads.doc(inputId(data.threadId, 'conversation'));
    const messageRef = ref.collection('messages').doc(inputId(data.messageId, 'message ID'));
    return db.runTransaction(async transaction => {
      await checkRestriction(transaction, uid);
      const thread = requireParticipant(await transaction.get(ref), uid);
      const message = (await transaction.get(messageRef)).data();
      if (!message || message.senderUid === uid || !thread.participants.includes(message.senderUid) ||
          !Number.isSafeInteger(message.sequence) || message.sequence < 1 || message.sequence > thread.messageSequence) {
        throw new HttpsError('failed-precondition', 'No readable message.');
      }
      const key = uid === thread.buyerUid ? 'buyerReadSequence' : 'sellerReadSequence';
      const previous = Number.isSafeInteger(thread[key]) ? thread[key] : 0;
      if (message.sequence <= previous) return { sequence: previous };
      await applyRateLimit(db, transaction, uid, 'readChat', 60);
      transaction.update(ref, { [key]: message.sequence });
      return { sequence: message.sequence };
    });
  }

  async function setListingChatBlocked(request) {
    const uid = verifiedUid(request);
    const data = inputObject(request.data);
    const threadId = inputId(data.threadId, 'conversation');
    if (typeof data.blocked !== 'boolean') {
      throw new HttpsError('invalid-argument', 'Invalid block setting.');
    }
    const ref = threads.doc(threadId);

    return db.runTransaction(async transaction => {
      await checkRestriction(transaction, uid);
      requireParticipant(await transaction.get(ref), uid);
      transaction.update(ref, {
        blockedBy: data.blocked ? FieldValue.arrayUnion(uid) : FieldValue.arrayRemove(uid),
      });
      return { blocked: data.blocked };
    });
  }

  async function reportListingChat(request) {
    const uid = verifiedUid(request);
    const data = inputObject(request.data);
    const threadId = inputId(data.threadId, 'conversation');
    const reason = inputText(data.reason, 500, 'reason');
    const ref = threads.doc(threadId);
    const reportRef = db.collection('chatReports').doc(stableId(threadId, uid));

    return db.runTransaction(async transaction => {
      await checkRestriction(transaction, uid);
      const thread = requireParticipant(await transaction.get(ref), uid);
      if ((await transaction.get(reportRef)).exists) return { reported: true };

      await applyRateLimit(db, transaction, uid, 'reportChat', 6);
      transaction.create(reportRef, {
        threadId,
        listingId: thread.listingId,
        reporterUid: uid,
        reason,
        createdAt: FieldValue.serverTimestamp(),
      });
      return { reported: true };
    });
  }

  return { startListingChat, sendListingMessage, markListingChatRead, setListingChatBlocked, reportListingChat };
}

module.exports = { chatHandlers };
