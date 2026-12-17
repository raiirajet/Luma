// Restricted on-demand assessment of existing reports, not a background surveillance job.
const {FieldPath}=require('firebase-admin/firestore');
const {publicSearchListing}=require('./listing-search');
const {estimateValue}=require('./limba-value');
const {listingSignals,chatSignals}=require('./fraud-signals');
const {activitySignals,linkReputation}=require('./fraud-context');
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const deletion=x=>['approved','processing','completed'].includes(x);
async function reportRisk(db,queue,report,actor,now=Date.now()){
 if(report.reporterUid===actor)return null;
 if(queue==='chatReports'){
  if(!validId(report.threadId)||!validId(report.reporterUid))return null;
  const thread=db.doc('chatThreads/'+report.threadId),snap=await thread.get(),row=snap.data();
  if(!Array.isArray(row?.participants)||row.participants.length!==2||!row.participants.includes(report.reporterUid)||row.participants.includes(actor))return null;
  const other=row.participants.find(x=>x!==report.reporterUid);
  if(!validId(other)||row.listingId!==report.listingId)return null;
  const del=db.doc('privacyDeletionRequests/'+other),reporterDel=db.doc('privacyDeletionRequests/'+report.reporterUid);
  if((await db.getAll(del,reporterDel)).some(x=>deletion(x.get('status'))))return null;
  const messages=(await thread.collection('messages').orderBy('sequence','desc').limit(20).get()).docs;
  const flag=db.doc('marketplaceRelease/v1_9'),reputation=db.doc('fraudLinkReputation/current');
  const enabled=(await flag.get()).get('limbaFraudLinkReputationEnabled')===true;
  const [latest,otherDel,ownDel,current,config]=await db.getAll(thread,del,reporterDel,flag,...(enabled?[reputation]:[]));
  if(!latest.updateTime?.isEqual(snap.updateTime)||[otherDel,ownDel].some(x=>deletion(x.get('status')))||current.get('limbaFraudHintsEnabled')!==true)return null;
  // Only reported counterparty's messages; no excerpts, URLs or identities in result.
  const cutoff=report.createdAt?.toMillis?.();if(!Number.isFinite(cutoff))return null;
  const scoped=messages.filter(x=>x.get('senderUid')===other&&Number.isFinite(x.get('createdAt')?.toMillis?.())&&x.get('createdAt').toMillis()<=cutoff).map(x=>x.data());
  return [...chatSignals(scoped),...(enabled&&current.get('limbaFraudLinkReputationEnabled')===true?linkReputation(scoped,config?.data(),now):[])];
 }
 if(queue!=='listingReports'||!validId(report.listingId))return null;
 const id=report.listingId,ref=db.doc('listings/'+id),subject=await ref.get(),row=subject.data();
 if(!publicSearchListing(id,row)||!validId(row.uid)||row.uid===actor||typeof row.country!=='string')return null;
 const query=await db.collection('listings').where('status','==','active').where('category','==','vehicles').where('make','==',row.make).where('model','==',row.model).where('country','==',row.country).orderBy('createdAt','desc').orderBy(FieldPath.documentId(),'desc').limit(31).get();
 const candidates=query.docs.filter(x=>x.id!==id&&validId(x.get('uid'))&&x.get('uid')!==actor&&publicSearchListing(x.id,x.data())).slice(0,30);
 const checks=candidates.length?await db.getAll(...candidates.flatMap(x=>[x.ref,db.doc('listingModeration/'+x.id),db.doc('accountRestrictions/'+x.get('uid')),db.doc('privacyDeletionRequests/'+x.get('uid'))])):[];
 const rows=[];
 for(let i=0;i<candidates.length;i++){
  const [live,hold,restriction,del]=checks.slice(i*4,i*4+4);
  if(live.updateTime?.isEqual(candidates[i].updateTime)&&!hold.exists&&restriction.get('active')!==true&&!deletion(del.get('status')))rows.push({id:live.id,row:live.data(),version:live.updateTime});
 }
 const generation=row.createdAt?.toMillis?.();
 const history=Number.isFinite(generation)?(await ref.collection('priceHistory').orderBy('changedAt','desc').limit(20).get()).docs.map(x=>x.data()).filter(x=>{const t=x.changedAt?.toMillis?.();return Number.isFinite(t)&&t>=generation&&t<=now;}):[];
 const [latest,hold,restriction,del]=await db.getAll(ref,db.doc('listingModeration/'+id),db.doc('accountRestrictions/'+row.uid),db.doc('privacyDeletionRequests/'+row.uid));
 if(!latest.updateTime?.isEqual(subject.updateTime)||hold.exists||restriction.get('active')===true||deletion(del.get('status')))return null;
 const hints=listingSignals(row,rows.map(x=>x.row),estimateValue(id,row,rows,now,{truncated:true}),history);
 // Existing quota counts new reservations, not published ads or automation.
 const usage=(await db.doc('marketplaceQuotas/'+row.uid+'/marketplaceQuotaWindows/listingUpload').get()).get('hour');
 if(Number.isSafeInteger(usage?.count)&&usage.count>=5&&Number.isFinite(usage.start)&&usage.start<=now&&now-usage.start<3600000)hints.push('riskUploadBurst');
 const flag=db.doc('marketplaceRelease/v1_9');
 const flags=await flag.get(),visual=flags.get('limbaFraudVisualEnabled')===true;
 if(flags.get('limbaFraudHintsEnabled')===true&&flags.get('limbaFraudActivityEnabled')===true){
  // Re-read the bounded sample before the optional cross-account/time hints.
  const latestRows=await db.getAll(ref,db.doc('listingModeration/'+id),db.doc('accountRestrictions/'+row.uid),db.doc('privacyDeletionRequests/'+row.uid),flag,
   ...rows.flatMap(x=>[db.doc('listings/'+x.id),db.doc('listingModeration/'+x.id),db.doc('accountRestrictions/'+x.row.uid),db.doc('privacyDeletionRequests/'+x.row.uid)]));
  const [l,h,r,d,f]=latestRows;
  if(l.updateTime?.isEqual(subject.updateTime)&&!h.exists&&r.get('active')!==true&&!deletion(d.get('status'))&&f.get('limbaFraudHintsEnabled')===true&&f.get('limbaFraudActivityEnabled')===true){
   const still=rows.filter((x,i)=>{const [a,b,c,d]=latestRows.slice(5+i*4,9+i*4);return a.updateTime?.isEqual(x.version)&&!b.exists&&c.get('active')!==true&&!deletion(d.get('status'));});
   hints.push(...activitySignals(row,still.map(x=>x.row),now));
  }
 }
 if(flags.get('limbaFraudPhotoEnabled')===true){
  try{
   const {getStorage}=require('firebase-admin/storage'),{photoMatch}=require('./fraud-photo');
   const recheck=async item=>{
    const [l,h,r,d,f]=await db.getAll(db.doc('listings/'+item.id),db.doc('listingModeration/'+item.id),db.doc('accountRestrictions/'+item.row.uid),db.doc('privacyDeletionRequests/'+item.row.uid),flag);
    return l.updateTime?.isEqual(item.version)&&publicSearchListing(item.id,l.data())&&!h.exists&&r.get('active')!==true&&!deletion(d.get('status'))&&f.get('limbaFraudHintsEnabled')===true&&f.get('limbaFraudPhotoEnabled')===true&&(!visual||f.get('limbaFraudVisualEnabled')===true);
   };
   const match=await photoMatch(getStorage().bucket(),{id,row,version:subject.updateTime},rows,recheck,visual);
   if(match==='exact')hints.push('riskSameBytes');else if(match==='similar')hints.push('riskVisualPhoto');
  }catch{}
 }
 return hints;
}
module.exports={reportRisk};
