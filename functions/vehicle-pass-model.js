const {stableId}=require('./model');
const TYPES=['identification','ownership','service','maintenance','repair','invoice','inspection','accident','damage','warranty','battery','modification','equipment'];
const DAY=86400000;
const ms=t=>typeof t?.toMillis==='function'?t.toMillis():NaN;
function passKey(id,listing){
 const t=listing?.createdAt;
 return typeof listing?.uid==='string'&&Number.isInteger(t?.seconds)&&Number.isInteger(t?.nanoseconds)?stableId('vehicle-pass-v1',id,listing.uid,t.seconds,t.nanoseconds):null;
}
function grantValid(grant,entry,uid,now){
 return grant?.recipientUid===uid&&grant.ownerUid===entry.uid&&grant.entryId===entry.id&&grant.passKey===entry.passKey&&ms(grant.expiresAt)>now;
}
function evidenceValid(e,entry,now){
 return !!e&&e.uid===entry.uid&&e.passKey===entry.passKey&&e.entryId===entry.id&&ms(e.expiresAt)>now&&Buffer.isBuffer(e.bytes)&&e.bytes.length>0&&e.bytes.length<=400*1024;
}
function summary(entry,now){
 return {id:entry.id,kind:entry.kind,date:entry.date,mileage:entry.mileage,status:ms(entry.evidenceExpiresAt)>now?'document_filed':'seller_claim'};
}
function exportEntry(row){return {listingId:row.listingId,kind:row.kind,date:row.date,mileage:row.mileage,notes:row.notes,vin:row.vin,public:row.public===true,createdAt:row.createdAt??null,purgeAt:row.purgeAt??null,evidenceExpiresAt:row.evidenceExpiresAt??null};}
function exportEvidence(row,now=Date.now()){
 const valid=ms(row.expiresAt)>now&&Buffer.isBuffer(row.bytes)&&row.bytes.length<=400*1024;
 return {listingId:row.listingId,entryId:row.entryId,expiresAt:row.expiresAt??null,mime:valid?'image/jpeg':null,base64:valid?row.bytes.toString('base64'):null};
}
module.exports={TYPES,DAY,ms,passKey,grantValid,evidenceValid,summary,exportEntry,exportEvidence};
