const { HttpsError } = require('firebase-functions/v2/https');
const { FieldPath } = require('firebase-admin/firestore');
const { inputId, inputObject, verifiedUid } = require('./model');
const { publicSearchListing } = require('./listing-search');
const { listingSearchPlace } = require('./search');
const { listingDistanceKm, isSupportedCountry } = require('./listing-places');
const DAY=86400000, MAX_AGE=90*DAY, MAX_SCAN=80, MIN_SAMPLE=6;
const ms=value=>typeof value?.toMillis==='function'?value.toMillis():NaN;
const norm=value=>typeof value==='string'?value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' '):'';
const price=value=>Number.isSafeInteger(value)&&value>0&&value<=999999999;
const known=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
const tokens=value=>new Set(norm(value).split(/[,;\s]+/u).filter(Boolean));
function overlap(a,b){const x=tokens(a),y=tokens(b);return x.size&&y.size?[...x].filter(k=>y.has(k)).length/new Set([...x,...y]).size:null;}
function qualified(id,row,now){
 return publicSearchListing(id,row)&&typeof row.uid==='string'&&/^[^/]{1,128}$/.test(row.uid)&&price(row.price)&&
 known(row.year,1950,new Date(now).getUTCFullYear()+1)&&known(row.mileage,0,1500000)&&known(row.power,1,2000)&&
 ['new','used'].includes(row.condition)&&['yes','no'].includes(row.accidentStatus)&&isSupportedCountry(row.country)&&
 ['make','model','country','fuel','transmission','body','sellerType'].every(k=>norm(row[k]))&&
 (norm(row.engineName)||known(row.engineCapacity,1,12000)||(row.fuel==='electric'&&Number.isFinite(row.batteryCapacityKwh)&&row.batteryCapacityKwh>0))&&
 Number.isFinite(ms(row.createdAt))&&now-ms(row.createdAt)>=0&&now-ms(row.createdAt)<=MAX_AGE;
}
function comparable(subject,row){
 if(!['make','model','country','fuel','transmission','body','condition','accidentStatus','sellerType','modelExtension','customsStatus'].every(k=>norm(subject[k])===norm(row[k])))return null;
 if(Math.abs(subject.year-row.year)>1||Math.abs(subject.mileage-row.mileage)>Math.max(10000,subject.mileage*.2)||Math.abs(subject.power-row.power)>Math.max(5,subject.power*.08))return null;
 if(norm(subject.engineName)||norm(row.engineName)){if(!norm(subject.engineName)||norm(subject.engineName)!==norm(row.engineName))return null;}
 if(known(subject.engineCapacity,1,12000)||known(row.engineCapacity,1,12000)){if(!known(subject.engineCapacity,1,12000)||!known(row.engineCapacity,1,12000)||Math.abs(subject.engineCapacity-row.engineCapacity)>100)return null;}
 if(subject.fuel==='electric'&&(!Number.isFinite(subject.batteryCapacityKwh)||!Number.isFinite(row.batteryCapacityKwh)||Math.abs(subject.batteryCapacityKwh-row.batteryCapacityKwh)>5))return null;
 // Drivetrain is not a validated listing field yet; never infer it from free text.
 const equipment=overlap(subject.equipmentText,row.equipmentText);
 if(equipment!==null&&equipment<.5)return null;
 if(norm(subject.modificationNotes)!==norm(row.modificationNotes))return null;
 const distance=listingDistanceKm(listingSearchPlace(subject),listingSearchPlace(row));
 return {regional:distance!==null?distance<=150:!!norm(subject.city)&&norm(subject.city)===norm(row.city),equipmentKnown:equipment!==null};
}
function estimateValue(id,subject,candidates,now,{truncated=false}={}){
 const unavailable=(reason,count=0)=>({status:'insufficient',reason,count,asOf:now,source:'limba-asking-prices'});
 if(!qualified(id,subject,now))return unavailable('subject');
 const distinct=new Map();
 for(const {id:otherId,row} of candidates){
  if(otherId===id||row?.uid===subject.uid||!qualified(otherId,row,now))continue;
  const match=comparable(subject,row);if(!match)continue;
  const existing=distinct.get(row.uid);
  if(!existing||ms(row.createdAt)>ms(existing.row.createdAt))distinct.set(row.uid,{row,...match});
 }
 const national=[...distinct.values()],regional=national.filter(x=>x.regional);
 const local=regional.length>=MIN_SAMPLE, sample=local?regional:national;
 if(sample.length<MIN_SAMPLE)return unavailable('sample',sample.length);
 const values=sample.map(x=>x.row.price).sort((a,b)=>a-b);
 // Nearest-rank quartiles are observed prices, not model-generated values.
 const quantile=q=>values[Math.max(0,Math.ceil(q*values.length)-1)];
 const lower=quantile(.25),upper=quantile(.75),median=quantile(.5);
 if((upper-lower)/median>.8)return unavailable('dispersion',sample.length);
 const equipmentCoverage=sample.filter(x=>x.equipmentKnown).length;
 return {status:'ok',source:'limba-asking-prices',asOf:now,country:subject.country,scope:local?'regional':'national',
 count:sample.length,lower,upper,median,listingPrice:subject.price,
 classification:subject.price<lower?'below':subject.price>upper?'above':'typical',
 quality:sample.length>=12&&local&&!truncated&&equipmentCoverage===sample.length&&(upper-lower)/median<=.3?'moderate':'limited',
 equipmentCoverage,truncated,oldestAt:Math.min(...sample.map(x=>ms(x.row.createdAt))),newestAt:Math.max(...sample.map(x=>ms(x.row.createdAt)))};
}
function limbaValueHandler(db,clock=Date.now){
 return async request=>{
  const uid=verifiedUid(request),data=inputObject(request.data),id=inputId(data.listingId,'listing ID');
  if(Object.keys(data).length!==1)throw new HttpsError('invalid-argument','Only a listing ID is accepted.');
  const now=clock();
  const [flag,subject,hold,restriction]=await db.getAll(db.doc('marketplaceRelease/v1_9'),db.doc('listings/'+id),db.doc('listingModeration/'+id),db.doc('accountRestrictions/'+uid));
  if(flag.get('limbaValueEnabled')!==true)throw new HttpsError('failed-precondition','Value unavailable.');
  if(restriction.get('active')===true)throw new HttpsError('permission-denied','Account restricted.');
  if(hold.exists||!publicSearchListing(id,subject.data()))throw new HttpsError('not-found','Listing unavailable.');
  if(!qualified(id,subject.data(),now))return estimateValue(id,subject.data(),[],now);
  // Only one bounded quota record per account, covered by existing data export/deletion.
  const quota=db.doc('users/'+uid+'/data/valueQuota');
  await db.runTransaction(async tx=>{
   const [old,gate,account]=await tx.getAll(quota,flag.ref,restriction.ref);
   if(gate.get('limbaValueEnabled')!==true)throw new HttpsError('failed-precondition','Value unavailable.');
   if(account.get('active')===true)throw new HttpsError('permission-denied','Account restricted.');
   const window=Math.floor(now/3600000),count=old.get('window')===window?(old.get('count')||0):0;
   if(count>=5)throw new HttpsError('resource-exhausted','Value request limit reached.');
   tx.set(quota,{window,count:count+1});
  });
  const row=subject.data();
  const snapshot=await db.collection('listings').where('status','==','active').where('category','==','vehicles')
   .where('make','==',row.make).where('model','==',row.model).where('country','==',row.country)
   .orderBy('createdAt','desc').orderBy(FieldPath.documentId(),'desc').limit(MAX_SCAN+1).get();
  const candidates=snapshot.docs.slice(0,MAX_SCAN).filter(x=>x.id!==id&&x.get('uid')!==row.uid&&qualified(x.id,x.data(),now)&&comparable(row,x.data()));
  // Revalidate listing state and seller restrictions before aggregation; no private records leave the server.
  const rows=[];
  for(let offset=0;offset<candidates.length;offset+=20){
   const batch=candidates.slice(offset,offset+20);
   const checks=await db.getAll(...batch.flatMap(x=>[x.ref,db.doc('listingModeration/'+x.id),db.doc('accountRestrictions/'+x.get('uid'))]));
   for(let i=0;i<batch.length;i++){
    const [live,moderation,seller]=checks.slice(i*3,i*3+3);
    if(!moderation.exists&&seller.get('active')!==true&&live.updateTime?.isEqual(batch[i].updateTime)&&qualified(live.id,live.data(),now))rows.push({id:live.id,row:live.data()});
   }
  }
  const [latest,latestHold,latestFlag,latestRestriction,subjectSeller]=await db.getAll(subject.ref,hold.ref,flag.ref,restriction.ref,db.doc('accountRestrictions/'+row.uid));
  if(latestRestriction.get('active')===true)throw new HttpsError('permission-denied','Account restricted.');
  if(subjectSeller.get('active')===true||latestHold.exists||!publicSearchListing(id,latest.data())||latestFlag.get('limbaValueEnabled')!==true)throw new HttpsError('failed-precondition','Value unavailable.');
  if(!latest.updateTime?.isEqual(subject.updateTime))throw new HttpsError('aborted','Listing changed. Retry.');
  return estimateValue(id,row,rows,now,{truncated:snapshot.size>MAX_SCAN});
 };
}
module.exports={limbaValueHandler,estimateValue,qualified,comparable};
