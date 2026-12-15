// Shared bounded text matching for the opt-in Firestore search and offline web client.
// No external calls or user data storage. Short identifiers and numbers stay exact.
const smartAliases = {
  vw:'volkswagen', merc:'mercedes', mercedesbenz:'mercedes',
  landrover:'land rover', gtr:'gt r', 'eauto':'electric', elektro:'electric',
  elektrisch:'electric', ev:'electric', benzin:'petrol', gasoline:'petrol',
  automatik:'automatic', automat:'automatic', schaltgetriebe:'manual',
  kombi:'wagon', estate:'wagon', limousine:'sedan'
};
export function smartTokens(value) {
  return String(value ?? '').slice(0,12000).normalize('NFKD').replace(/\p{M}/gu,'')
    .toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/)
    .filter(Boolean).flatMap(token=>(Object.hasOwn(smartAliases,token)?smartAliases[token]:token).split(' '));
}
export function smartNear(a,b) {
  if(a===b)return true;
  if(a.length<4||b.length<4||/\d/.test(a+b)||Math.abs(a.length-b.length)>1)return false;
  let i=0,j=0,edits=0;
  while(i<a.length&&j<b.length){
    if(a[i]===b[j]){i++;j++;continue;}
    if(++edits>1)return false;
    if(a.length===b.length){
      if(a[i]===b[j+1]&&a[i+1]===b[j]){i+=2;j+=2;}
      else{i++;j++;}
    }else if(a.length>b.length)i++;else j++;
  }
  return edits+(a.length-i)+(b.length-j)<=1;
}
export function smartTextMatch(query,value,identity=value) {
  const wanted=smartTokens(query);
  if(!wanted.length)return !String(query??'').trim();
  if(wanted.length>24)return false;
  const actual=smartTokens(value);
  const names=smartTokens(identity);
  return wanted.every(q=>actual.some(token=>token===q||(!/\d/.test(q)&&q.length>=3&&token.startsWith(q)))||
    names.some(token=>smartNear(q,token)));
}
export function smartListingKeyword(query,car) {
  const identity=[car.title,car.make,car.model,car.modelExtension,car.engineName].join(' ');
  return smartTextMatch(query,[identity,car.city,car.description,car.serviceHistory,car.modificationNotes,
    car.fuel,car.transmission,car.body].join(' '),identity);
}
export function smartSuggestions(query,values,limit=12) {
  const q=String(query??'').trim();
  return [...new Set(values.filter(v=>typeof v==='string'&&v.trim()&&v.length<=120))]
    .filter(v=>!q||smartTextMatch(q,v)).sort((a,b)=>{
      const prefix=v=>smartTokens(v).join(' ').startsWith(smartTokens(q).join(' '))?0:1;
      return prefix(a)-prefix(b)||a.localeCompare(b,'en');
    }).slice(0,limit);
}


// Optional seller-declared specs; absent values never satisfy an active numeric filter.
export const smartSpecRanges = Object.freeze({
 consumptionTo:['consumptionL100km',0.1,100,'max'],
 electricConsumptionTo:['electricConsumptionKwh100km',0.1,200,'max'],
 batteryCapacityFrom:['batteryCapacityKwh',0.1,500,'min'],
 rangeFrom:['electricRangeKm',1,2000,'min']
});
export const smartSpecFilterKeys = ['equipmentTerm',...Object.keys(smartSpecRanges)];
export function smartSpecNumber(raw,min,max){
 const text=String(raw??'').trim();
 if(!text)return undefined;
 if(!/^\d+(?:[.,]\d{1,3})?$/.test(text))return null;
 const number=Number(text.replace(',','.'));
 return Number.isFinite(number)&&number>=min&&number<=max?number:null;
}
export function matchesSmartSpecs(car,filters){
 if(filters.equipmentTerm&&!smartTextMatch(filters.equipmentTerm,car.equipmentText??'', ''))return false;
 return Object.entries(smartSpecRanges).every(([key,[field,min,max,direction]])=>{
  if(!filters[key])return true;
  const raw=car[field];
  const target=smartSpecNumber(filters[key],min,max);
  return typeof raw==='number'&&Number.isFinite(raw)&&raw>=min&&raw<=max&&typeof target==='number'&&
    (direction==='min'?raw>=target:raw<=target);
 });
}
