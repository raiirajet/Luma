// Manual review of a specific private Vehicle Pass evidence revision.
// Never an official authenticity/ownership statement, no public badge.
const {createHash}=require('node:crypto');
const {evidenceValid,ms}=require('./vehicle-pass-model');
const {stableId}=require('./model');
const {evidencePages}=require('./private-evidence-format');
const reviewDigest=(entry,proof,now)=>{
 if(!evidenceValid(proof,entry,now))return null;
 const pages=evidencePages(proof),hashes=pages.map(b=>createHash('sha256').update(b).digest('hex'));
 // Preserve legacy single-JPEG digests; a v2 digest binds every page in order.
 return stableId(proof.formatVersion===2?'pass-review-v2':'pass-review-v1',entry.uid,entry.listingId,entry.passKey,entry.id,entry.kind,
  entry.date,entry.mileage,entry.notes,entry.vin,ms(proof.expiresAt),proof.formatVersion===2?hashes:hashes[0]);
};
function reviewStatus(entry,proof,now){
 const r=entry?.documentReview;
 if(!r||!['pending','in_review','reviewed','rejected','withdrawn','revoked'].includes(r.state))return 'not_requested';
 if(['pending','in_review','reviewed'].includes(r.state)&&(!(ms(r.expiresAt)>now)||!r.digest||reviewDigest(entry,proof,now)!==r.digest))return 'expired';
 return r.state;
}
function exportReview(row){
 const r=row?.documentReview;
 if(!r||!['pending','in_review','reviewed','rejected','withdrawn','revoked'].includes(r.state))return null;
 // Historical decision only, not current validity; no reviewer identities or digest.
 return {recordedState:r.state,requestedAt:r.requestedAt??null,updatedAt:r.updatedAt??null,expiresAt:r.expiresAt??null,
 reason:typeof r.reason==='string'?r.reason:null,scope:'manual_document_review'};
}
module.exports={reviewDigest,reviewStatus,exportReview};
