// Private, server-only Trust case model. No public badges or entitlement changes.
const {stableId}=require('./model');
const {boundedJpeg}=require('./private-evidence-format');
const KINDS=['identity','company'];
const DAY=86400000, REVIEW_MS=7*DAY, VERIFIED_MS=90*DAY, AUDIT_MS=90*DAY;
const caseKey=(uid,kind)=>stableId('limba-trust-v1',uid,kind);
const millis=value=>typeof value?.toMillis==='function'?value.toMillis():NaN;
function effectiveState(row,now=Date.now()){
 if(!row||!['pending','in_review','confirmed','rejected','expired','revoked'].includes(row.state))return 'not_checked';
 if(['pending','in_review','confirmed'].includes(row.state)&&!(millis(row.expiresAt)>now))return 'expired';
 if(row.state==='confirmed'&&row.revocation)return 'in_review';
 return row.state;
}
function hasEvidence(row,evidence,now=Date.now()){
 return !!row&&!!evidence&&['pending','in_review'].includes(row.state)&&millis(row.expiresAt)>now&&
 evidence.uid===row.uid&&evidence.attempt===row.attempt&&millis(evidence.expiresAt)>now&&millis(evidence.expiresAt)===millis(row.expiresAt)&&boundedJpeg(evidence.bytes);
}
function exportCase(row,evidence,uid,now=Date.now()){
 if(!row||row.uid!==uid||!KINDS.includes(row.kind))return null;
 const included=hasEvidence(row,evidence,now);
 return {kind:row.kind,status:effectiveState(row,now),createdAt:row.createdAt??null,updatedAt:row.updatedAt??null,
 expiresAt:row.expiresAt??null,reason:typeof row.reason==='string'?row.reason:null,
 evidenceIncluded:included,evidenceMime:included?'image/jpeg':null,evidenceBase64:included?evidence.bytes.toString('base64'):null};
}
module.exports={KINDS,DAY,REVIEW_MS,VERIFIED_MS,AUDIT_MS,caseKey,millis,effectiveState,hasEvidence,exportCase};
