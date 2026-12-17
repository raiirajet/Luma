// Read-only evidence overview. No identity/document proof is collected in block 3.1.
const { HttpsError }=require('firebase-functions/v2/https');
const { inputId }=require('./model');
const { recentIdentity }=require('./privacy-moderation');
const { KINDS,caseKey,effectiveState }=require('./trust-case-model');
function trustChecks(record,dealer,uid){
 const status=dealer?.status;
 const reviewer=dealer?.reviewerUid;
 const reviewed=typeof reviewer==='string'&&reviewer.length>0&&reviewer!==uid;
 const dealerStatus=status==='pending'?'pending':status==='in_review'&&reviewed?'in_review':
  status==='approved'&&reviewed&&record.emailVerified===true?'confirmed':
  status==='rejected'&&reviewed?'rejected':status==='revoked'?'revoked':'not_checked';
 const phone=typeof record.phoneNumber==='string'&&record.phoneNumber.length>0&&
  Array.isArray(record.providerData)&&record.providerData.some(p=>p.providerId==='phone'&&p.phoneNumber===record.phoneNumber);
 return {email:record.emailVerified===true?'confirmed':'not_checked',phone:phone?'confirmed':'not_checked',
 identity:'not_checked',company:'not_checked',dealer:dealerStatus,ownership:'not_checked',documents:'not_checked'};
}
function trustStatusHandler(db,auth){
 return async request=>{
  const uid=inputId(recentIdentity(request),'account');
  const data=request.data??{};
  if(typeof data!=='object'||Array.isArray(data)||Object.keys(data).length)throw new HttpsError('invalid-argument','No target account allowed.');
  const [flag,restriction,deletion,dealer]=await db.getAll(db.doc('marketplaceRelease/v1_9'),db.doc('accountRestrictions/'+uid),db.doc('privacyDeletionRequests/'+uid),db.doc('dealerApplications/'+uid));
  if(flag.get('limbaTrustEnabled')!==true)throw new HttpsError('failed-precondition','Trust unavailable.');
  if(restriction.get('active')===true||['approved','processing','completed'].includes(deletion.get('status')))throw new HttpsError('permission-denied','Trust unavailable.');
  const record=await auth.getUser(uid);
  if(record.disabled||record.uid!==uid||(record.tokensValidAfterTime&&request.auth.token.auth_time<Math.floor(Date.parse(record.tokensValidAfterTime)/1000)))throw new HttpsError('permission-denied','Trust unavailable.');
  const [latestFlag,latestRestriction,latestDeletion,latestDealer]=await db.getAll(db.doc('marketplaceRelease/v1_9'),db.doc('accountRestrictions/'+uid),db.doc('privacyDeletionRequests/'+uid),db.doc('dealerApplications/'+uid));
  if(latestFlag.get('limbaTrustEnabled')!==true||latestRestriction.get('active')===true||['approved','processing','completed'].includes(latestDeletion.get('status')))throw new HttpsError('permission-denied','Trust unavailable.');
  const checks=trustChecks(record,latestDealer.data(),uid);
  const reviewEnabled=latestFlag.get('limbaTrustReviewEnabled')===true;
  if(reviewEnabled){
   const [f,r,d,...cases]=await db.getAll(db.doc('marketplaceRelease/v1_9'),db.doc('accountRestrictions/'+uid),db.doc('privacyDeletionRequests/'+uid),...KINDS.map(kind=>db.doc('trustCases/'+caseKey(uid,kind))));
   if(f.get('limbaTrustEnabled')!==true||f.get('limbaTrustReviewEnabled')!==true||r.get('active')===true||['approved','processing','completed'].includes(d.get('status')))throw new HttpsError('permission-denied','Trust unavailable.');
   for(let i=0;i<KINDS.length;i++){const row=cases[i].data();if(row?.uid===uid&&row.kind===KINDS[i])checks[KINDS[i]]=effectiveState(row);}
  }
  return {checks,vehicleDocumentReviewer:latestFlag.get('limbaVehiclePassEnabled')===true&&latestFlag.get('limbaVehicleDocumentReviewEnabled')===true&&record.emailVerified===true&&request.auth.token.email_verified===true&&record.customClaims?.limbaTrustReviewer===true&&request.auth.token.limbaTrustReviewer===true,reviewEnabled:reviewEnabled&&record.emailVerified===true,canReview:reviewEnabled&&record.emailVerified===true&&record.customClaims?.limbaTrustReviewer===true&&request.auth.token.limbaTrustReviewer===true};
 };
}
module.exports={trustChecks,trustStatusHandler};
