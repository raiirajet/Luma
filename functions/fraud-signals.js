// Advisory signals only: no score, sanction, persisted profile or diagnosis.
const price=x=>Number.isSafeInteger(x)&&x>0&&x<=999999999;
const norm=x=>typeof x==='string'?x.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu,' '):'';
const codes=['riskLowPrice','riskPriceChange','riskDuplicateListing','riskSamePhoto','riskPayment','riskLink','riskSpam','riskSameBytes','riskVisualPhoto','riskUploadBurst','riskListingBurst','riskCrossAccountDuplicate','riskListedDomain'];
function listingSignals(subject,candidates,estimate,history){
 const hints=new Set();
 if(estimate?.status==='ok'&&estimate.count>=6&&price(estimate.median)&&price(subject.price)&&subject.price<estimate.median*.6&&subject.price<estimate.lower)hints.add('riskLowPrice');
 if(history.some(x=>price(x.previousPrice)&&price(x.price)&&Math.abs(x.price-x.previousPrice)/x.previousPrice>=.4))hints.add('riskPriceChange');
 const fields=['make','model','country','fuel','transmission','body','condition'];
 const photos=new Set(Array.isArray(subject.images)?subject.images.filter(x=>typeof x==='string'&&x.length<=2048):[]);
 for(const row of candidates){
  if(fields.every(k=>norm(subject[k])&&norm(subject[k])===norm(row[k]))&&['year','mileage','power','price'].every(k=>Number.isSafeInteger(subject[k])&&subject[k]===row[k])&&norm(subject.description).length>=40&&norm(subject.description)===norm(row.description))hints.add('riskDuplicateListing');
  if(Array.isArray(row.images)&&row.images.some(x=>typeof x==='string'&&photos.has(x)))hints.add('riskSamePhoto');
 }
 return [...hints];
}
function chatSignals(messages){
 const hints=new Set(),counts=new Map();
 for(const x of messages.slice(0,20)){
  const body=norm(x.text).slice(0,2000);if(!body)continue;
  if(/(?:advance payment|wire transfer|gift card|crypto payment|anzahlung|vorkasse|gutscheinkarte|western union|parapagim|kapar[ae]|avans|преди плащане|plată în avans|ön ödeme)/iu.test(body))hints.add('riskPayment');
  if(/(?:https?:\/\/|www\.)[^\s]+/iu.test(body))hints.add('riskLink');
  if(body.length>=16){const n=(counts.get(body)||0)+1;counts.set(body,n);if(n>=3)hints.add('riskSpam');}
 }
 return [...hints];
}
module.exports={codes,listingSignals,chatSignals};
