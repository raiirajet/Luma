// Shared web-client persistence and search contract. No browser dependency in the helpers.
const LEGACY_KEYS = Object.freeze({language:'locale', countries:'preferredCountries', favorites:'favorites', searches:'searches', swipeSeen:'swipeTutorialSeen'});
export const SEARCH_FILTER_LENGTHS = Object.freeze({
 keyword:120, make:35, model:65, priceTo:12, yearFrom:4, mileageTo:12,
 fuel:16, transmission:16, body:16, sellerType:20, priceFrom:12, yearTo:4,
 mileageFrom:12, powerFrom:10, powerTo:10, engineTerm:80, capacityFrom:10, capacityTo:10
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
