// Shared web-client persistence and search contract. No browser dependency in the helpers.
const LEGACY_KEYS = Object.freeze({language:'locale', countries:'preferredCountries', favorites:'favorites', searches:'searches', swipeSeen:'swipeTutorialSeen'});
export const SEARCH_FILTER_LENGTHS = Object.freeze({
 keyword:120, make:35, model:65, priceTo:12, yearFrom:4, mileageTo:12,
 fuel:16, transmission:16, body:16, sellerType:20, priceFrom:12, yearTo:4,
 mileageFrom:12, powerFrom:10, powerTo:10, engineTerm:80, capacityFrom:10, capacityTo:10,
 equipmentTerm:120, consumptionTo:10, electricConsumptionTo:10, batteryCapacityFrom:10, rangeFrom:10
});
export const blankFilters = Object.freeze(Object.fromEntries(Object.keys(SEARCH_FILTER_LENGTHS).map(key=>[key,''])));
function isRecord(value){return value !== null && typeof value==='object' && !Array.isArray(value)}
export function restoreClientValue(storage, name, fallback){
 try {
  const current=storage.getItem(`luma_auto_${name}`);
  const legacy=Object.hasOwn(LEGACY_KEYS,name)?storage.getItem(`luma_${LEGACY_KEYS[name]}`):null;
  const raw=current??legacy;
  if(raw===null)return fallback;
  const value=JSON.parse(raw);
  if(value===null)return fallback;
  if(Array.isArray(fallback)){
   if(!Array.isArray(value))return fallback;
   const field=name.split(':').at(-1);
   if(['favorites','countries'].includes(field))return value.filter(item=>typeof item==='string'&&item.length>0);
   if(field==='searches')return normalizeSavedSearches(value);
   if(field==='previewCars')return value.filter(isRecord);
   return value;
  }
  if(fallback!==null&&typeof fallback==='object')return isRecord(value)?value:fallback;
  if(fallback===null)return isRecord(value)?value:fallback;
  return typeof value===typeof fallback?value:fallback;
 } catch { return fallback; }
}
export function persistClientValue(storage,name,value){
 try {storage.setItem(`luma_auto_${name}`,JSON.stringify(value));return true} catch {return false}
}
export function validRadius(value){
 return typeof value?.placeId==='string'&&/^gn-\d{1,10}$/.test(value.placeId)&&[25,50,100,250].includes(value.km);
}
export function normalizeStoredSearch(stored){
 const radius=validRadius(stored?.radius)?{placeId:stored.radius.placeId,km:stored.radius.km}:null;
 return {
  filters:Object.fromEntries(Object.entries(SEARCH_FILTER_LENGTHS).map(([field,limit])=>[field,typeof stored?.filters?.[field]==='string'?stored.filters[field].trim().slice(0,limit):''])),
  sort:['priceLow','priceHigh'].includes(stored?.sort)?stored.sort:'latest',
  radius,radiusName:radius&&typeof stored.radiusName==='string'?stored.radiusName:''
 };
}

export function normalizeSavedSearches(value){
 if(!Array.isArray(value))return [];
 return value.filter(isRecord).map(item=>{
  const {filters,radius}=normalizeStoredSearch(item);
  const result={name:typeof item.name==='string'?item.name.slice(0,120):'',filters,
   countries:Array.isArray(item.countries)?item.countries.filter(code=>typeof code==='string'):[]};
  if(radius)result.radius=radius;
  return result;
 });
}

// Dashboard never introduces sample, owned-private, inactive or unverified-price records.
export function dashboardListings(pool, {personal=false, recent=[], searches=[], favorites=[], notices=[]}={}) {
 const real=[...new Map(pool.filter(car=>car?.status==='active'&&car.category==='vehicles'&&typeof car.id==='string'&&car.id&&!car.id.startsWith('demo-')&&!car.isDemo&&!car.isPreview&&Number.isFinite(Number(car.price))&&Number(car.price)>0).map(car=>[car.id,car])).values()];
 const time=car=>Number(car.createdAt)||0;
 const newest=real.filter(car=>time(car)>0).sort((a,b)=>time(b)-time(a)).slice(0,6);
 if(!personal)return {newest,recent:[],matches:[],drops:[],categories:[]};
 const byId=new Map(real.map(car=>[car.id,car]));
 // Only exact positive make/body/fuel preferences; do not claim full saved-search matching.
 const fields=['make','body','fuel'];
 const norm=v=>String(v||'').trim().toLowerCase();
 const categories=[...new Set(searches.map(s=>s?.filters?.body).filter(v=>['suv','sedan','wagon','hatchback','coupe'].includes(v)))];
 const matches=real.filter(car=>searches.some(s=>{
  const f=s?.filters||{};const chosen=fields.filter(k=>norm(f[k]));
  return chosen.length>0&&chosen.every(k=>norm(f[k])===norm(car[k]))&&(!s.countries?.length||s.countries.includes(car.country));
 })).sort((a,b)=>time(b)-time(a)).slice(0,6);
 const drops=real.filter(car=>favorites.includes(car.id)&&notices.some(n=>n.kind==='priceDrop'&&n.listingId===car.id&&Number(n.price)===Number(car.price)&&Number(n.previousPrice)>Number(car.price))).slice(0,6);
 return {newest,recent:[...new Set(recent)].map(id=>byId.get(id)).filter(Boolean).slice(0,6),matches,drops,categories};
}

// Only actual listing media, at most the existing six-photo limit. No prefetching.
export function cardPhotoUrls(car, validate) {
 const source=Array.isArray(car?.images)?car.images.slice(0,6):[];
 const photos=[...new Set(source.map(validate).filter(Boolean))];
 return photos.length?photos:[validate(car?.image)].filter(Boolean);
}
export function cardEvidence(car, notices=[], now=Date.now()) {
 if(!car||car.status!=='active'||car.isDemo||car.isPreview||String(car.id||'').startsWith('demo-'))return {recent:false,drop:null};
 const created=car.createdAt, price=car.price;
 const recent=Number.isFinite(created)&&created>0&&created<=now&&now-created<=7*86400000;
 const drop=Number.isFinite(price)&&price>0?notices.find(n=>n?.kind==='priceDrop'&&n.listingId===car.id&&n.price===price&&Number.isFinite(n.previousPrice)&&n.previousPrice>price):null;
 return {recent,drop:drop?drop.previousPrice:null};
}

// Detail presentation only: do not infer absent specs or turn missing numbers into zero.
export function detailKnownNumber(value, min=0, max=Number.MAX_SAFE_INTEGER){
 return typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max?value:null;
}
export function detailPhotoEntries(car, validate){
 const rows=Array.isArray(car?.images)?car.images.slice(0,6):[];
 const seen=new Set();const result=[];
 for(const [slot,raw] of rows.entries()){
  const src=validate(raw);if(src&&!seen.has(src)){seen.add(src);result.push({slot,src});}
 }
 if(!result.length){const src=validate(car?.image);if(src)result.push({slot:0,src});}
 return result;
}
export function detailCapabilities(car, viewer, {preview=false}={}){
 const live=Boolean(car&&car.status==='active'&&car.uid&&!preview&&!car.isDemo&&!car.isPreview&&!String(car.id||'').startsWith('demo-'));
 const own=Boolean(viewer&&car?.uid===viewer);
 return {message:live&&!own,compare:car?.status==='active',share:live,report:live&&!own,dealer:live&&car.sellerType==='dealer'};
}

// Profile counters describe only the current account's loaded data, never global totals.
export function profileOverview(user, listings=[],favorites=[],searches=[],inbox={}){
 if(!user?.uid)return {name:'',email:'',verified:null,own:null,favorites:null,searches:null,chats:null,notifications:null};
 const email=typeof user.email==='string'?user.email.trim():'';
 const name=typeof user.displayName==='string'?user.displayName.trim().slice(0,100):'';
 const countIds=items=>new Set(items.filter(x=>typeof x==='string'&&x)).size;
 const unread=v=>Number.isInteger(v)&&v>0?v:null;
 return {name:name||email,email:name&&email!==name?email:'',verified:user.isPreview?null:user.emailVerified===true,
 own:new Set(listings.filter(x=>x?.uid===user.uid&&x.category==='vehicles'&&x.id&&Boolean(x.isPreview)===Boolean(user.isPreview)).map(x=>x.id)).size,
 favorites:countIds(favorites),searches:searches.length,chats:user.isPreview?null:unread(inbox.unreadChats),notifications:user.isPreview?null:unread(inbox.unreadNotifications)};
}
export function profileAdminAllowed(roles){return ['moderator','privacyAdmin','dealerAdmin'].some(key=>roles?.[key]===true);}


// Search presentation: report loaded matches rather than a fabricated total.
export function activeFilterCount(filters,countries=[],radius=null){
 return Object.values(filters||{}).filter(v=>typeof v==='string'&&v.trim()).length+new Set(countries).size+(radius?1:0);
}
export function searchCountState({pending=false,failed=false,hasMore=false,limited=false}={}){
 return pending||failed||hasMore||limited?'loaded':'complete';
}
export function validFilterRanges(filters){
 for(const [from,to,max] of [['priceFrom','priceTo',999999999],['yearFrom','yearTo',2100],['mileageFrom','mileageTo',1500000],['powerFrom','powerTo',2000],['capacityFrom','capacityTo',12000]]){
  for(const key of [from,to]){const v=String(filters[key]??'').trim();if(v&&(!/^\d+$/.test(v)||Number(v)>max||(key.startsWith('year')&&Number(v)<1950)))return false;}
  if(filters[from]&&filters[to]&&Number(filters[from])>Number(filters[to]))return false;
 }
 return true;
}


// Drive recommendations: local and opt-in; only already loaded real active listings.
export const DRIVE_TTL=30*86400000;
const driveId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(id)&&!id.startsWith('demo-')&&!id.startsWith('preview-');
export const driveReal=car=>driveId(car?.id)&&car.status==='active'&&car.category==='vehicles'&&!car.isDemo&&!car.isPreview;
const driveNorm=v=>typeof v==='string'?v.trim().toLowerCase().slice(0,80):'';
const driveFields=['make','model','body','fuel'];
export function normalizeDrivePrefs(raw,now=Date.now()){
 const p={favorites:raw?.favorites===true,searches:raw?.searches===true,swipes:raw?.swipes===true,history:[]};
 if(p.swipes&&Array.isArray(raw?.history)){
  const seen=new Set();
  for(const x of raw.history){
   if(!driveId(x?.id)||!['view','skip','interest'].includes(x.kind)||!Number.isSafeInteger(x.at)||x.at>now||x.at<now-DRIVE_TTL||seen.has(x.id))continue;
   seen.add(x.id);p.history.push({id:x.id,kind:x.kind,at:x.at});if(p.history.length>=100)break;
  }
 }
 return p;
}
export function driveRecord(raw,car,kind,now=Date.now()){
 const p=normalizeDrivePrefs(raw,now);
 if(!p.swipes||!driveReal(car)||!['view','skip','interest'].includes(kind))return p;
 const previous=p.history.find(x=>x.id===car.id);
 if(kind==='view'&&previous&&previous.kind!=='view')return p;
 return {...p,history:[{id:car.id,kind,at:now},...p.history.filter(x=>x.id!==car.id)].slice(0,100)};
}
export function driveSimilarity(a,b){
 if(!driveReal(a)||!driveReal(b)||a.id===b.id)return 0;
 const equal=k=>!!driveNorm(a[k])&&driveNorm(a[k])===driveNorm(b[k]);
 return (equal('make')?3:0)+(equal('make')&&equal('model')?4:0)+(equal('body')?2:0)+(equal('fuel')?1:0);
}
export function driveRank(pool,{prefs={},favorites=[],searches=[],references=[],now=Date.now()}={}){
 const p=normalizeDrivePrefs(prefs,now);
 const byId=new Map();
 for(const car of pool)if(driveReal(car)&&!byId.has(car.id))byId.set(car.id,car);
 const real=[...byId.values()];
 const ref=new Map([...references.filter(driveReal),...real].map(c=>[c.id,c]));
 const favoriteSet=new Set(favorites.filter(driveId));
 const fav=p.favorites?[...favoriteSet].map(id=>ref.get(id)).filter(Boolean).slice(0,100):[];
 const signals=p.swipes?p.history.filter(x=>x.kind==='interest').map(x=>ref.get(x.id)).filter(Boolean):[];
 const history=new Map(p.history.map(x=>[x.id,x.kind]));
 const rows=real.map((car,index)=>{
  const reasons=[];let score=0;
  if(p.favorites&&(favoriteSet.has(car.id)||fav.some(c=>driveSimilarity(c,car)>=3))){score+=4;reasons.push('driveReasonFavorite');}
  if(p.searches&&searches.slice(0,20).some(s=>{
   const f=s?.filters||{};const keys=driveFields.filter(k=>driveNorm(f[k]));
   return keys.length>0&&keys.every(k=>driveNorm(f[k])===driveNorm(car[k]))&&(!s.countries?.length||s.countries.includes(car.country));
  })){score+=3;reasons.push('driveReasonSearch');}
  if(p.swipes&&signals.some(c=>driveSimilarity(c,car)>=3)){score+=2;reasons.push('driveReasonSwipe');}
  const seen=history.has(car.id);
  if(seen)score-=history.get(car.id)==='skip'?8:3;
  return {car,reasons,seen,score,index};
 });
 if(!p.favorites&&!p.searches&&!p.swipes)return rows;
 rows.sort((a,b)=>b.score-a.score||a.index-b.index);
 // Every third slot can diversify brands among comparable/unseen candidates.
 const out=[];
 while(rows.length){
  let i=0;
  if(out.length%3===2&&rows.length>1){
   const last=driveNorm(out.at(-1).car.make);
   const other=rows.findIndex(x=>!x.seen&&driveNorm(x.car.make)&&driveNorm(x.car.make)!==last);
   if(other>=0)i=other;
  }
  out.push(rows.splice(i,1)[0]);
 }
 return out;
}
export function driveDeck(previous,ranked){
 const ids=new Set(ranked);const kept=[...new Set(previous)].filter(id=>ids.has(id));
 const known=new Set(kept);return [...kept,...[...ids].filter(id=>!known.has(id))];
}

// The public listener is authoritative; a previous search page or cached favorite is not.
export function publicInventoryRows(rows){
 const unique=new Map();
 for(const c of rows){
  if(!c||typeof c.id!=='string'||!c.id||c.id.startsWith('demo-')||c.isDemo||c.isPreview||c.category!=='vehicles'||c.status!=='active'||typeof c.make!=='string'||!c.make.trim()||typeof c.model!=='string'||!c.model.trim())continue;
  unique.set(c.id,Object.fromEntries(['id','category','status','make','model','country','engineName','fuel','transmission','body','sellerType'].map(k=>[k,typeof c[k]==='string'?c[k]:''])));
 }
 return [...unique.values()];
}
export const LOCAL_RESULT_BATCH=48;
export function localResultWindow(items,limit){return items.slice(0,Math.max(LOCAL_RESULT_BATCH,limit));}

// Validate server-only aggregate format before exposing it to the UI.
export function inventoryAggregateRows(rows){
 const fields=['country','make','model','engineName','fuel','transmission','body','sellerType'];
 const unique=new Map();
 for(const row of rows){
  if(!row||typeof row.id!=='string'||! /^[a-f0-9]{64}$/.test(row.id)||!Number.isSafeInteger(row.count)||row.count<=0||!fields.every(k=>typeof row[k]==='string')||!row.make.trim()||!row.model.trim())continue;
  unique.set(row.id,{...Object.fromEntries(fields.map(k=>[k,row[k]])),id:row.id,category:'vehicles',status:'active',inventoryCount:row.count});
 }
 return [...unique.values()];
}
export function inventoryFacetCounts(rows,field,make,model,normalizeMake,canonicalMake){
 const counts=new Map();
 for(const c of rows){
  if(make&&normalizeMake(canonicalMake(c.make))!==normalizeMake(canonicalMake(make)))continue;
  if(model&&normalizeMake(c.model)!==normalizeMake(model))continue;
  const value=field==='make'?canonicalMake(c.make):c[field];
  if(typeof value!=='string'||!value.trim())continue;
  const n=Number.isSafeInteger(c.inventoryCount)&&c.inventoryCount>0?c.inventoryCount:1;
  const key=field==='make'||field==='model'?normalizeMake(value):value;
  const old=counts.get(key);
  counts.set(key,{name:old&&old.name<value?old.name:value,count:(old?.count||0)+n});
 }
 return new Map([...counts.values()].map(({name,count})=>[name,count]));
}
