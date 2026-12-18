import {scanPhoto,scanSimilar,scanViews,scanMissing} from './limba-scan.js';
import {installRulePhotoReader,rulePhotoPath} from './limba-rule-photos.js';
import {createPrivacyUI} from './limba-privacy-ui.js';
import {createDealerAccountUI} from './limba-dealer-ui.js';
import {releaseText} from './release-i18n.js';
import {createLimbaMarketplace,listingPhotoDetail,listingPhotoDetailsFromForm,listingBatteryFromForm,savedSearchKey} from './limba-market-ui.js';
import {LANGS,tr,GTR_COPY} from './cars-i18n.js';
import {icon} from './icons.js';
import {ft} from './feature-i18n.js';
import {mvpText} from './mvp-i18n.js';
import {lux} from './limba-lux.js';
import {createLimbaExperiences,comparisonIds} from './limba-lux-ui.js';
import {searchLabel} from './search-filters-i18n.js';
import {CAR_MAKES,normalizeMake,resolveCarMake,validCarMake,modelSuggestions,engineReferences} from './car-brands.js';
import {EEA_ENGINE_SNAPSHOT,eeaEngineRows} from './eea-engine-reference.js';
import {createWebMarketplaceSearch} from './limba-web-search.js';
import {mountListingWizard,clearDeviceDraftPhotos,readDeviceDraftPhotoSnapshot} from './limba-drafts.js';
import {restoreClientValue,persistClientValue,blankFilters,normalizeStoredSearch,normalizeSavedSearches,dashboardListings,cardPhotoUrls,cardEvidence,detailKnownNumber,detailPhotoEntries,detailCapabilities,profileOverview,profileAdminAllowed,activeFilterCount,searchCountState,validFilterRanges,publicInventoryRows,inventoryAggregateRows,inventoryFacetCounts,LOCAL_RESULT_BATCH,localResultWindow,normalizeDrivePrefs,driveReal,driveRank,driveRecord,driveSimilarity,driveDeck} from './limba-client-state.js';
import {listingBadges} from './functions/listing-badges.mjs';
import {smartListingKeyword,smartTextMatch,smartSuggestions,smartSpecRanges,smartSpecFilterKeys,smartSpecNumber,matchesSmartSpecs} from './functions/smart-search.mjs';

const $=id=>document.getElementById(id);
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COUNTRIES=[['AL','🇦🇱','Albania'],['TR','🇹🇷','Türkiye'],['GR','🇬🇷','Greece'],['RS','🇷🇸','Serbia'],['SI','🇸🇮','Slovenia'],['XK','🇽🇰','Kosovo'],['MK','🇲🇰','North Macedonia'],['HR','🇭🇷','Croatia'],['BA','🇧🇦','Bosnia and Herzegovina'],['ME','🇲🇪','Montenegro'],['BG','🇧🇬','Bulgaria'],['RO','🇷🇴','Romania']];
// One fictional sample listing. Photo shows a real black Nissan GT-R, but does not
// document this sample's year, equipment, mileage, service history or asking price.
// Photo: Joshua Spence, CC BY-SA 4.0, Wikimedia Commons.
const GTR_PHOTO='https://upload.wikimedia.org/wikipedia/commons/thumb/a/ae/Nissan_GT-R_R35_Black_Edition.JPG/1280px-Nissan_GT-R_R35_Black_Edition.JPG';
const GTR_PHOTO_PAGE='https://commons.wikimedia.org/wiki/File:Nissan_GT-R_R35_Black_Edition.JPG';
const offlinePreview=window.LIMBA_OFFLINE_PREVIEW===true;
const DEMO=offlinePreview?[{
 id:'demo-nissan-gtr',category:'vehicles',status:'active',make:'Nissan',model:'GT-R',
 title:'Nissan GT-R R35 Black Edition',year:2013,mileage:49500,fuel:'petrol',
 transmission:'automatic',body:'coupe',power:550,engineName:'3.8 V6 Bi-Turbo VR38DETT',engineCapacity:3800,price:68900,country:'HR',city:'Zagreb',
 sellerType:'privateSeller',condition:'used',accidentStatus:'unknown',conditionNote:'',color:'black',image:GTR_PHOTO,images:[GTR_PHOTO],
 description:'',uid:null,contactEmail:'',createdAt:Date.now(),isDemo:true
}]:[];
function restore(name,fallback){try{return restoreClientValue(window.localStorage,name,fallback)}catch{return fallback}}
function persist(name,val){try{persistClientValue(window.localStorage,name,val)}catch{}}
let dashboardRecent=[];
let profileRoleGeneration=0,profileRoles=null,profileRolesUid=null;
const quickCompareIds=new Set();
let quickCompareGeneration=0;
let drivePhotoId=null,drivePhotoIndex=0;
let driveEnabled=false,driveOrder=[],driveUndo=[],driveCurrentId=null,driveContext='',driveRows=new Map();
let dashboardAccountSwitching=false;
let dashboardMarkup='';
const state={locale:restore('language','de'),view:'home',filters:{...blankFilters},sort:'latest',radius:null,radiusName:'',countries:restore('countries',[]),favorites:restore('favorites',[]).filter(id=>!String(id).startsWith('demo-')||(offlinePreview&&id==='demo-nissan-gtr')),searches:restore('searches',[]),listings:[...(offlinePreview?restore('previewCars',[]).filter(x=>x?.isPreview&&x?.id):[]),...DEMO],swipeIndex:0,user:null,firebaseReady:false,fb:null,photoIndex:0,swipeSeen:restore('swipeSeen',false)};
const previewSession=offlinePreview?restore('previewSession',null):null;if(typeof previewSession?.username==='string'&&/^[a-z0-9._-]{3,32}$/.test(previewSession.username)&&previewSession.username!=='limba'){const username=previewSession.username;state.user={uid:'preview-'+username,email:username,isPreview:true,emailVerified:true};state.favorites=restore('user:'+state.user.uid+':favorites',[]);state.searches=restore('user:'+state.user.uid+':searches',[]);state.countries=restore('user:'+state.user.uid+':countries',[])}
if(!LANGS.some(([c])=>c===state.locale))state.locale='de';
const T=k=>tr(k,state.locale);
const F=k=>ft(k,state.locale);
const W=k=>mvpText(k,state.locale);
const X=k=>lux(k,state.locale);
const S=k=>searchLabel(k,state.locale);
const L=k=>releaseText(state.locale,k);
let photoReplacementEnabled=false;
let photoTransformEnabled=false,limbaScanEnabled=false;
let listingUploadResumeEnabled=false;
let listingUploadChunkEnabled=false;
let smartSpecsEnabled=offlinePreview;
let warrantyEnabled=offlinePreview;
let aiEnabled=false,aiModelEnabled=false,aiTextEnabled=false;
const compactSearchFilters=filters=>Object.fromEntries(Object.entries(filters).filter(([key,value])=>!smartSpecFilterKeys.includes(key)||String(value).trim()));
function smartFilterState(){return compactSearchFilters(state.filters);}
function validSearchInput(){return validFilterRanges(state.filters)&&Object.entries(smartSpecRanges).every(([key,[,min,max]])=>!state.filters[key]||smartSpecNumber(state.filters[key],min,max)!==null);}
function showFilterValidation(){const valid=validSearchInput();const node=$('filterValidation');node.hidden=valid;node.textContent=valid?'':L('filterInvalid');$('saveSearchBtn').disabled=!valid;return valid;}
function warrantyControl(existing){if(!warrantyEnabled)return '';return `<label>${h(L('compareWarranty'))} · ${h(X('sellerClaims'))}<select name="warrantyStatus">${['unknown','yes','no'].map(v=>`<option value="${v}" ${v===(existing?.warrantyStatus||'unknown')?'selected':''}>${h(L(({unknown:'officialUnknown',yes:'officialYes',no:'officialNo'})[v]))}</option>`).join('')}</select></label>`;}
function smartSpecControls(existing){if(!smartSpecsEnabled)return '';return `<label class="full-span">${h(L('equipmentText'))}<textarea name="equipmentText" maxlength="500" rows="2">${h(existing?.equipmentText||'')}</textarea></label>`+Object.values(smartSpecRanges).map(([field,min,max])=>`<label>${h(L(field))}<input name="${field}" type="number" min="${min}" max="${max}" step="0.001" value="${h(existing?.[field]??'')}"></label>`).join('');}
function smartListingFields(form,existing,fd){const result={};if(!form.elements.namedItem('equipmentText'))return result;const equipment=String(fd.get('equipmentText')||'').trim();if(equipment.length>500)return null;if(equipment)result.equipmentText=equipment;else if(existing?.equipmentText)result.equipmentText=null;for(const [field,min,max] of Object.values(smartSpecRanges)){const value=smartSpecNumber(fd.get(field),min,max);if(value===null)return null;if(value!==undefined)result[field]=value;else if(existing?.[field]!==undefined)result[field]=null;}return result;}
function persistAccount(name,value){
 const uid=state.user?.uid;
 persist(uid?'user:'+uid+':'+name:name,value);
}
function loadSearchState(uid){
 const stored=restore((uid?'user:'+uid+':':'')+'currentSearch',{});
 Object.assign(state,normalizeStoredSearch(stored));
}
loadSearchState(state.user?.uid);
function searchHistoryKey(){return (state.user?.uid?'user:'+state.user.uid+':':'')+'smartSearchHistory';}
function readSmartHistory(){const stored=restore(searchHistoryKey(),[]);return Array.isArray(stored)?stored.filter(v=>typeof v==='string'&&v.trim()).slice(0,12):[];}
function rememberSmartSearch(){const term=state.filters.keyword.trim().slice(0,120);if(term)persist(searchHistoryKey(),[term,...readSmartHistory().filter(v=>v!==term)].slice(0,12));}
function searchInventory(){
 const source=offlinePreview?state.listings:confirmedInventory;
 return source.filter(c=>c.category==='vehicles'&&c.status==='active'&&(!c.isPreview||offlinePreview&&state.user?.isPreview&&c.uid===state.user.uid)&&(!state.countries.length||state.countries.includes(c.country)));
}
function inventoryCounts(field,make='',model=''){
 return inventoryFacetCounts(searchInventory(),field,make,model,normalizeMake,resolveCarMake);
}
function inventoryValues(field, make='', model=''){
 return [...inventoryCounts(field,make,model).keys()].sort((a,b)=>a.localeCompare(b));
}
function refreshSmartSuggestions(){
 const history=readSmartHistory();
 const values=searchInventory().flatMap(c=>[resolveCarMake(c.make),c.model,[c.make,c.model].filter(Boolean).join(' ')]);
 const keyword=$('keyword');if(keyword)$('keywordSuggestions').innerHTML=smartSuggestions(keyword.value,values).map(v=>`<option value="${h(v)}"></option>`).join('');
 $('clearSearchHistory').hidden=!history.length;
 const engine=$('engineTerm');if(engine)$('engineSuggestions').innerHTML=smartSuggestions(engine.value,inventoryValues('engineName',state.filters.make,state.filters.model)).map(v=>`<option value="${h(v)}"></option>`).join('');
}
function searchChanged(){
 localResultLimit=LOCAL_RESULT_BATCH;
 resetDriveSession();
 persistAccount('currentSearch',{filters:state.filters,sort:state.sort,radius:state.radius,radiusName:state.radiusName});
 if(showFilterValidation())marketplaceSearch.refresh();else if(marketplaceSearch.enabled)marketplaceSearch.invalidate();
 renderAll();
}
function switchAccount(user){
 dashboardAccountSwitching=true;
 const previousUid=state.user?.uid;
 if(previousUid!==user?.uid&&($('marketThreads')||$('marketMessageList')||$('marketNotifications')||$('modalContent')?.querySelector('.compare-table,#limbaAiForm,#driveSettingsForm')||$('dealerPublicLoading')||$('dealerStockGrid')||(previousUid&&($('detailBack')||$('sellForm')))))closeModal();
 state.user=user;
 if(previousUid!==user?.uid){
  if(previousUid)void clearDeviceDraftPhotos(previousUid).catch(()=>{});
  dashboardRecent=[];
  profileRoleGeneration++;profileRoles=null;profileRolesUid=null;
  $('settingsCatAdmin').hidden=true;$('settingsCatAdmin').open=false;$('settingsCatDealers').open=false;
  quickCompareIds.clear();luxUI.clearAll();quickCompareGeneration++;drivePhotoId=null;drivePhotoIndex=0;resetDriveSession();
  if($('dashboardKeyword'))$('dashboardKeyword').value='';
  loadSearchState(user?.uid);
  if(!pendingContact||previousUid)searchAnchor=null;
  if(previousUid||pendingContact?.uid&&pendingContact.uid!==user?.uid)clearContact();
  else if(pendingContact&&user)savePendingContact({...pendingContact,uid:user.uid});
  favoriteCars.clear();
 }
 marketUI.connectAccount(user);
 dealerUI.connectAccount(user);
 const suffix=user?.uid?'user:'+user.uid+':':'';
 state.favorites=restore(suffix+'favorites',[]).filter(x=>!String(x).startsWith('demo-')||(offlinePreview&&x==='demo-nissan-gtr'));
 state.searches=restore(suffix+'searches',[]);
 state.countries=[...new Set(restore(suffix+'countries',[]))].filter(code=>COUNTRIES.some(([valid])=>valid===code));
 dashboardAccountSwitching=false;marketplaceSearch.refresh({force:true});renderDashboard();renderProfile();
 if(['settings','account'].includes(state.view))void refreshProfileRoles();
}
let localResultLimit=LOCAL_RESULT_BATCH;
let confirmedInventory=[],serverActive=[],serverOwned=[],unsubscribeOwned=null,unsubscribeSearches=null,unsubscribeFavorites=null,accountLoad=0;
const favoriteCars=new Map();
let listingLoad = offlinePreview ? 'ready' : 'loading';
let legacyRetry;
let legacyDeadline;
let advanceSwipeAfterPage = false;

function beginListingLoad() {
 listingLoad = 'loading';
 clearTimeout(legacyDeadline);
 legacyDeadline = setTimeout(() => {
  if (listingLoad === 'loading' && !marketplaceSearch.enabled) {
   listingLoad = 'failed';
   renderAll();
  }
 }, 12000);
}

async function retryListingLoad() {
 if (legacyRetry) return legacyRetry();
 beginListingLoad();
 renderAll();
 if (!await connectFirebase()) {
  listingLoad = 'failed';
  renderAll();
 }
}
let listingSearchEndpoint = null;
const marketplaceSearch=createWebMarketplaceSearch({valid:validSearchInput,request:(_, data)=>callSecureMarketplace(listingSearchEndpoint, data),
 criteria:()=>({filters:smartFilterState(),countries:state.countries,sort:state.sort==='latest'?'recent':state.sort,
  ...(state.radius?{radius:state.radius}:{})}),update:mergeListings});
function mergeListings(){
 const local=offlinePreview?restore('previewCars',[]).filter(x=>x?.isPreview&&x?.id):[];
 const active=marketplaceSearch.enabled?marketplaceSearch.items:serverActive;
 const combined=new Map([...DEMO,...local,...active,...favoriteCars.values(),...serverOwned].map(car=>[car.id,car]));
 state.listings=Array.from(combined.values());
 renderAll();
}

const D=k=>(GTR_COPY[state.locale]||GTR_COPY.de)[k]||GTR_COPY.de[k]||k;
const price=x=>new Intl.NumberFormat(state.locale==='cnr'?'sr-Latn':state.locale,{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(Number(x)||0);
const displayCurrencies = ['EUR', 'MKD', 'ALL', 'RSD', 'CHF'];
const cachedRates = restore('displayRates', {});
let rateTable = {};
let currency = 'EUR';
let currencyRequest;
let currencyError = false;
function validRate(row) {
 const age = Date.now() - Date.parse(row?.date);
 return Number.isFinite(row?.rate) && row.rate > 0 && age > -86400000 && age <= 7 * 86400000;
}
function displayPrice(amount) {
 const quote = rateTable[currency];
 if (currency === 'EUR' || !validRate(quote)) return price(amount);
 return '≈ ' + new Intl.NumberFormat(state.locale === 'cnr' ? 'sr-Latn' : state.locale, {
  style: 'currency', currency, maximumFractionDigits: 0,
 }).format((Number(amount) || 0) * quote.rate);
}
async function changeCurrency(value) {
 if (!displayCurrencies.includes(value)) return;
 currency = value;
 $('displayCurrency').value=value;$('settingsCurrency').value=value;
 currencyError = false;
 persist('displayCurrency', value);
 renderAll();
 if (value === 'EUR' || validRate(rateTable[value])) return;
 rateTable = Object.fromEntries(displayCurrencies.filter(code => validRate(cachedRates?.[code]))
  .map(code => [code, cachedRates[code]]));
 if (validRate(rateTable[value])) renderAll();
 try {
  currencyRequest ??= fetch('https://api.frankfurter.dev/v2/rates?base=EUR&quotes=MKD,ALL,RSD,CHF', {
   referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(6500),
  }).then(response => {
   if (!response.ok) throw new Error('Reference rates unavailable');
   return response.json();
  }).then(rows => {
   for (const row of rows) {
    if (row.base === 'EUR' && displayCurrencies.includes(row.quote) && validRate(row)) {
     rateTable[row.quote] = { rate: row.rate, date: row.date };
    }
   }
   persist('displayRates', rateTable);
  }).finally(() => { currencyRequest = null; });
  await currencyRequest;
 } catch {
  // A valid cached rate is still usable with its quotation date.
 }
 currencyError = currency !== 'EUR' && !validRate(rateTable[currency]);
 renderAll();
}
function renderCurrencyStatus() {
 const rate = rateTable[currency];
 $('exchangeRateStatus').textContent = currency === 'EUR' ? '' : validRate(rate) ?
  L('rateReference') + ' ' + rate.date + ' · Frankfurter' : L(currencyError ? 'rateUnavailable' : 'loading');
 $('settingsCurrency').value=currency;$('settingsCurrencyStatus').textContent=$('exchangeRateStatus').textContent;
}
function customsLabel(listing) {
 if (listing.customsCountry !== listing.country) return L('customsUnknown');
 return L(({cleared: 'customsCleared', importRequired: 'customsRequired'})[listing.customsStatus] || 'customsUnknown');
}
const number=x=>new Intl.NumberFormat(state.locale==='cnr'?'sr-Latn':state.locale).format(Number(x)||0);
const flag=c=>COUNTRIES.find(x=>x[0]===c)?.[1]||'🌐';
const countryLabel=c=>{if(c==='XK')return ({de:'Kosovo',en:'Kosovo',sq:'Kosovë',tr:'Kosova',el:'Κόσοβο','sr-Cyrl':'Косово',mk:'Косово',bg:'Косово'})[state.locale]||'Kosovo';try{return new Intl.DisplayNames([state.locale==='cnr'?'sr-Latn':state.locale],{type:'region'}).of(c)||c}catch{return COUNTRIES.find(x=>x[0]===c)?.[2]||c}};
const safeURL=v=>{const s=String(v||'');if(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]{1,1400000}$/.test(s))return s;if(s==='assets/limba/icons/car.png')return s;try{const x=new URL(s);return x.protocol==='https:'&&!x.username&&!x.password?x.href:''}catch{return ''}};
const labelFor=(field,v)=>T(v||field);
const isSample=x=>x?.id==='demo-nissan-gtr';
const isDemo=x=>Boolean(x?.isDemo||x?.isPreview||String(x?.id||'').startsWith('demo-'));
const toast=(msg)=>{$('toast').textContent=msg;$('toast').classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').classList.remove('visible'),3200)};
const luxUI=createLimbaExperiences({el:$,state,filtered:()=>filtered(),performanceWindow:cars=>marketplaceSearch.enabled?cars:localResultWindow(cars,localResultLimit),carCard,cardGallery,price,number,flag,countryLabel,h,safeURL,T,F,X,L,isDemo,openDetails:openListing,modal,toast,selection:quickCompareIds,allowPreview:offlinePreview,fetchFresh:id=>fetchListing(id,{fresh:!offlinePreview}),loadSaved:()=>state.user?.uid&&!state.user.isPreview?restore('user:'+state.user.uid+':comparison',[]):[],saveSaved:ids=>!!state.user?.uid&&!state.user.isPreview&&persistClientValue(window.localStorage,'user:'+state.user.uid+':comparison',ids),attachValue:(car,target)=>marketUI.attachLimbaValue(car,target),clearQuick:()=>{quickCompareIds.clear();quickCompareGeneration++;syncQuickCompare();}});
const marketUI=createLimbaMarketplace({el:$,state,h,price,number,L,T,F,W,X,modal,toast,openAuth,openListing,callSecureMarketplace,renderSavedSearches,queueContact,currentRadarSearch:()=>({filters:smartFilterState(),countries:[...state.countries],...(state.radius?{radius:state.radius}:{})}),radarFilterTitle:searchFilterTitle,onHomeData:()=>{if(!dashboardAccountSwitching)renderAll();}});
const privacyUI=createPrivacyUI({state,el:$,modal,toast,call:callSecureMarketplace,openAuth,L,localComparison:uid=>comparisonIds(restore('user:'+uid+':comparison',[])),clearLocalComparison:uid=>persistClientValue(window.localStorage,'user:'+uid+':comparison',[]),localDrive:uid=>drivePrefs(uid),clearLocalDrive:uid=>{if(storeDrivePrefs(uid,{}))resetDriveSession();},clearLocalPhotos:uid=>clearDeviceDraftPhotos(uid),localPhotoSnapshot:uid=>readDeviceDraftPhotoSnapshot(uid)});
const dealerUI=createDealerAccountUI({el:$,state,h,L,T,modal,toast,openAuth,carCard,openListing,countryLabel,COUNTRIES,number,callSecureMarketplace,onProfileChange:renderProfile});
let searchAnchor, restoreAnchorPending=false, lastResultMarkup;
let pendingContact;
try{
 const item=JSON.parse(sessionStorage.getItem(key('pendingContact')));
 if(typeof item?.id==='string'&&Date.now()-item.since<30*60*1000)pendingContact=item;
}catch{}
function savePendingContact(item){
 pendingContact=item;
 try{
  if(item)sessionStorage.setItem(key('pendingContact'),JSON.stringify(item));else sessionStorage.removeItem(key('pendingContact'));
 }catch{}
}
function clearContact(){savePendingContact(null)}
function queueContact(id){
 savePendingContact({id,uid:state.user?.uid||null,since:Date.now()});
 openAuth();
}
async function resumeContact(){
 const action=pendingContact, user=state.user;
 if(!action||!user||user.isPreview||action.uid&&action.uid!==user.uid)return;
 if(Date.now()-action.since>=30*60*1000){clearContact();return}
 if(!user.emailVerified){openAuth();return}
 if(action.inFlight)return;
 action.inFlight=true;
 const guard=()=>pendingContact===action&&state.user?.uid===user.uid;
 try{
  const listing=await fetchListing(action.id,{fresh:true});
  if(!guard())return;
  if(!listing||listing.status!=='active')throw new Error('Inactive listing');
  if(listing.uid===user.uid){clearContact();marketUI.openInbox();return}
  showDetails(listing.id,{listing,fromHistory:history.state?.lumaDetail===listing.id});
  clearContact();
  void marketUI.startChat(listing,$('detailContact'));
 }catch{
  if(guard()){clearContact();closeModal();toast(L('listingUnavailable'))}
 }
}
function applyTranslations(){document.documentElement.lang=state.locale;document.title=`Limba Auto · ${T('heroTitle1')}`;document.querySelector('meta[name="description"]').content=T('footerCar');document.querySelector('meta[property="og:title"]').content=document.title;document.querySelector('meta[property="og:description"]').content=T('heroDescription');document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=T(el.dataset.i18n)});document.querySelectorAll('[data-release]').forEach(el=>{el.textContent=L(el.dataset.release)});marketUI.updateInboxButton();document.querySelectorAll('[data-lux]').forEach(el=>{el.textContent=X(el.dataset.lux)});document.querySelectorAll('[data-filter]').forEach(el=>{el.textContent=S(el.dataset.filter)});document.querySelectorAll('[data-filter-aria]').forEach(el=>{el.setAttribute('aria-label',S(el.dataset.filterAria))});document.querySelectorAll('[data-i18n-aria]').forEach(el=>el.setAttribute('aria-label',T(el.dataset.i18nAria)));document.querySelectorAll('[data-i18n-placeholder]').forEach(el=>el.placeholder=T(el.dataset.i18nPlaceholder));$('loginText').textContent=state.user?(state.user.email?.split('@')[0]||T('logout')):T('login');$('loginBtn').setAttribute('aria-label',$('loginText').textContent);$('accountSignInText').textContent=state.user?L('accountNav'):T('login');$('accountOpenBtn').querySelector('span').textContent=$('accountSignInText').textContent;$('accountStatus').textContent=state.user?.isPreview?F('previewMode'):T(state.user?'profileSync':'guestSync');$('settingsLanguageLabel').textContent=F('chooseLanguage');$('swipeHelp').setAttribute('aria-label',T('learnSwipeAgain'));$('swipeHome').setAttribute('aria-label',T('backToMarket'));$('swipeFavorite').setAttribute('aria-label',T('saveFavourites'));$('modalClose').setAttribute('aria-label',T('cancel'));$('swipeTutorialBack').querySelector('span').textContent=D('backToCar');document.querySelector('.swipe-photo').setAttribute('aria-label',T('swipeTitle'));renderHeaderSection();renderInputs();renderAll()}
function opts(items,first,chosen){return `<option value="">${h(T(first))}</option>`+items.map(v=>`<option value="${h(v)}" ${chosen===v?'selected':''}>${h(T(v))}</option>`).join('')}
let catalogChooser=null;
function setupCatalogChooser(ids=['make','model']){const controller=new AbortController();
 const closers={};
 function listFor(id){
  const selling=ids[0]==='sellMake';
  if(id===ids[0])return selling?CAR_MAKES:inventoryValues('make');
  if(selling)return $(ids[0]).value.trim()?modelSuggestions($(ids[0]).value,state.listings):[];
  return inventoryValues('model',$(ids[0]).value);
 }
 function close(id){$(id+'Dropdown').classList.add('hidden');$(id).setAttribute('aria-expanded','false');$(id).removeAttribute('aria-activedescendant');closers[id].active=-1;}
 function paint(id,all=false){
  const input=$(id),box=$(id+'Dropdown'),term=all?'':normalizeMake(input.value);
  const raw=listFor(id),items=term?(id===ids[0]?smartSuggestions(term,raw,raw.length):raw.filter(s=>normalizeMake(s).includes(term))):raw;
  const counts=ids[0]==='make'?inventoryCounts(id,id==='model'?$(ids[0]).value:''):null;
  const current=closers[id];current.items=items;current.active=-1;
  let html=`<p class="catalog-count">${items.length} ${S('catalogCount')}</p>`;
  if(!raw.length&&id===ids[1]&&!$(ids[0]).value.trim()&&ids[0]==='sellMake')html+=`<p class="catalog-hint">${h(S('chooseMake'))}</p>`;
  else if(!items.length)html+=`<p class="catalog-hint">${h(S('catalogEmpty'))}</p>`;
  else html+=`<button type="button" class="catalog-option catalog-clear" data-catalog-option="${id}" data-catalog-choice="">${h(id===ids[0]?T('allMakes'):T('allModels'))}</button>`+items.map((name,i)=>`<button type="button" class="catalog-option" id="${id}Item${i}" role="option" data-catalog-option="${id}" data-catalog-choice="${h(name)}">${h(name)}${counts?.has(name)?' ('+number(counts.get(name))+')':''}</button>`).join('');
  box.innerHTML=html;
 }
 function open(id,all=false){
  for(const other of Object.keys(closers))if(other!==id)close(other);
  paint(id,all);$(id+'Dropdown').classList.remove('hidden');$(id).setAttribute('aria-expanded','true');
 }
 function choose(id,value){const input=$(id),previous=input.value;input.value=value;if(id===ids[0]&&previous!==value&&$(ids[1]).value){$(ids[1]).value='';$(ids[1]).dispatchEvent(new Event('input',{bubbles:true}))}input.dispatchEvent(new Event('input',{bubbles:true}));close(id);input.blur()}
 for(const id of ids){
  closers[id]={items:[],active:-1};
  const input=$(id),button=document.querySelector(`[data-catalog-toggle="${id}"]`);
  input.addEventListener('focus',()=>open(id));
  input.addEventListener('click',()=>open(id));
  input.addEventListener('input',()=>{if(!$(id+'Dropdown').classList.contains('hidden'))paint(id)});
  button.addEventListener('click',()=>{const expanded=input.getAttribute('aria-expanded')==='true';if(expanded){close(id);input.blur()}else{input.focus();open(id,true)}});
  input.addEventListener('keydown',e=>{
   const isOpen=input.getAttribute('aria-expanded')==='true';
   if(e.key==='Escape'&&isOpen){e.preventDefault();e.stopPropagation();close(id);return}
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();if(!isOpen)open(id);
    const choices=[...$(id+'Dropdown').querySelectorAll('.catalog-option:not(.catalog-clear)')];
    if(!choices.length)return;
    const next=e.key==='ArrowDown'?Math.min(choices.length-1,closers[id].active+1):Math.max(0,closers[id].active-1);
    closers[id].active=next;
    choices.forEach((opt,i)=>opt.classList.toggle('is-active',i===next));
    choices[next].scrollIntoView({block:'nearest'});input.setAttribute('aria-activedescendant',choices[next].id);
   }else if(e.key==='Enter'&&isOpen&&closers[id].active>=0){
    e.preventDefault();choose(id,closers[id].items[closers[id].active]);
   }
  });
 }
 document.addEventListener('pointerdown',e=>{
  for(const id of ids)if(!e.target.closest('.catalog-select')?.contains($(id))){close(id)}
 },{signal:controller.signal});
 document.addEventListener('click',e=>{const opt=e.target.closest('[data-catalog-option]');if(opt&&ids.includes(opt.dataset.catalogOption))choose(opt.dataset.catalogOption,opt.dataset.catalogChoice)},{signal:controller.signal});
 return {close,refresh:id=>{if($(id)?.getAttribute('aria-expanded')==='true')paint(id)},destroy:()=>controller.abort()};
}
function renderModelOptions(){const models=inventoryValues('model',state.filters.make);$('modelOptions').innerHTML=models.map(v=>`<option value="${h(v)}"></option>`).join('');catalogChooser?.refresh('model')}
function refreshInventoryOptions(){
 const f=state.filters;
 $('makeOptions').innerHTML=inventoryValues('make').map(v=>`<option value="${h(v)}"></option>`).join('');
 catalogChooser?.refresh('make');renderModelOptions();
 for(const field of ['fuel','transmission','body','sellerType']){
  const allowed={fuel:['petrol','diesel','hybrid','electric'],transmission:['manual','automatic'],body:['suv','sedan','wagon','hatchback','coupe'],sellerType:['privateSeller','dealer']}[field];
  const available=inventoryValues(field,f.make,f.model),values=allowed.filter(v=>available.includes(v));
  const first={fuel:'allFuel',transmission:'allTransmission',body:'allBody',sellerType:'allSeller'}[field];
  // Retain a saved/current unavailable filter until the user explicitly clears it.
  const markup=opts(values,first,f[field])+(f[field]&&!values.includes(f[field])?`<option hidden selected value="${h(f[field])}">${h(T(f[field]))}</option>`:'');
  if($(field).dataset.inventoryMarkup!==markup){$(field).innerHTML=markup;$(field).dataset.inventoryMarkup=markup;}
  if($(field).value!==f[field])$(field).value=f[field];
 }
}
function renderInputs(){const f=state.filters;refreshInventoryOptions();
 const yearOptions=Array.from({length:new Date().getFullYear()-1949},(_,i)=>new Date().getFullYear()+1-i);['yearFrom','yearTo'].forEach(field=>{$(field).innerHTML=`<option value="">${h(T('allYear'))}</option>`+yearOptions.map(y=>`<option value="${y}">${y}</option>`).join('')});$('mileageTo').placeholder=S('maxKm');$('mileageFrom').placeholder=S('minKm');$('powerFrom').placeholder=S('minHp');$('powerTo').placeholder=S('maxHp');$('engineTerm').placeholder=S('engineInfo');$('sort').innerHTML=[['latest','newest'],['priceLow','priceLow'],['priceHigh','priceHigh']].map(([v,l])=>`<option value="${v}">${h(T(l))}</option>`).join('');for(const id of Object.keys(f))if($(id))$(id).value=f[id];$('sort').value=state.sort||'latest'}
function setFilter(field,val){state.filters[field]=val;if(field==='make'){state.filters.model='';$('model').value='';renderModelOptions()}searchChanged()}
function filtered(){if(!validSearchInput())return [];if(marketplaceSearch.enabled)return marketplaceSearch.items;if(state.radius)return [];
 const f=state.filters;const term=f.keyword.trim();
 const pool=offlinePreview?state.listings:serverActive;
 let items=pool.filter(x=>{
 if(x.category!=='vehicles'||(x.status&&x.status!=='active'))return false;
 if(x.isPreview&&(!state.user?.isPreview||x.uid!==state.user.uid))return false;
 if(state.countries.length&&!state.countries.includes(x.country))return false;
 if(term&&!smartListingKeyword(term,x))return false;
 if(f.make&&!smartTextMatch(resolveCarMake(f.make),resolveCarMake(x.make)))return false;if(f.model&&!smartTextMatch(f.model,x.model))return false;
 if(f.body&&x.body!==f.body)return false;if(f.fuel&&x.fuel!==f.fuel)return false;if(f.transmission&&x.transmission!==f.transmission)return false;if(f.sellerType&&x.sellerType!==f.sellerType)return false;
 for(const [field,from,to] of [['price','priceFrom','priceTo'],['year','yearFrom','yearTo'],['mileage','mileageFrom','mileageTo'],['power','powerFrom','powerTo']]){if(!f[from]&&!f[to])continue;const raw=x[field];const n=typeof raw==='number'||(typeof raw==='string'&&raw.trim())?Number(raw):NaN;if(!Number.isFinite(n)||(f[from]&&n<Number(f[from]))||(f[to]&&n>Number(f[to])))return false;}
 if(f.engineTerm&&!smartTextMatch(f.engineTerm,x.engineName))return false;
 if(f.capacityFrom&&(!Number.isFinite(Number(x.engineCapacity))||!x.engineCapacity||Number(x.engineCapacity)<Number(f.capacityFrom)))return false;
 if(f.capacityTo&&(!Number.isFinite(Number(x.engineCapacity))||!x.engineCapacity||Number(x.engineCapacity)>Number(f.capacityTo)))return false;return matchesSmartSpecs(x,f)});
 if(state.sort==='priceLow')items.sort((a,b)=>a.price-b.price);else if(state.sort==='priceHigh')items.sort((a,b)=>b.price-a.price);else items.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));return items}
function cardGallery(car,{favorite=true}={}){
 const photos=cardPhotoUrls(car,v=>v==='assets/limba/icons/car.png'?'':safeURL(v)), liked=state.favorites.includes(car.id);
 const photo=photos[0]||'assets/limba/icons/car.png';
 return `<div class="car-img card-gallery" data-card-photos="${h(JSON.stringify(photos))}" data-photo-position="0">
  <img loading="lazy" src="${h(photo)}" alt="${h(car.title)}" draggable="false">
  ${favorite?`<button class="card-heart ${liked?'active':''}" type="button" data-like="${h(car.id)}" aria-pressed="${liked}" aria-label="${h(T('saveFavourites'))}">${icon('heart')}</button>`:''}
  ${photos.length?`<span class="card-photo-count" role="status" aria-live="polite">${h(L('photoNumber'))} 1 / ${photos.length}</span>`:''}
  ${photos.length>1?`<button type="button" class="card-photo-prev" data-card-step="-1" aria-label="${h(L('prevPhoto'))}">${icon('arrow_left')}</button><button type="button" class="card-photo-next" data-card-step="1" aria-label="${h(L('nextPhoto'))}">${icon('arrow_right')}</button>`:''}
 </div>`;
}
function stepCardPhoto(gallery,delta){
 let photos;try{photos=JSON.parse(gallery.dataset.cardPhotos)}catch{return;}
 if(!Array.isArray(photos)||photos.length<2)return;
 const index=(Number(gallery.dataset.photoPosition)+delta+photos.length)%photos.length;
 const src=safeURL(photos[index]);if(!src)return;
 gallery.dataset.photoPosition=String(index);
 gallery.querySelector('img').setAttribute('src',src);
 gallery.querySelector('.card-photo-count').textContent=L('photoNumber')+' '+(index+1)+' / '+photos.length;
}
async function verifyCardDealer(button){
 const uid=button.dataset.cardDealer,viewer=state.user?.uid;
 if(!state.fb||!uid||uid===viewer||uid.includes('/')){toast(L('featureUnavailable'));return;}
 button.disabled=true;
 try{
  const m=state.fb.modules,profile=(await m.getDocFromServer(m.doc(state.fb.db,'dealerProfiles',uid))).data();
  if(button.isConnected&&viewer===state.user?.uid)button.textContent=L(profile?.published?'dealerApprovedPublic':'dealerProfileUnavailable');
 }catch{if(button.isConnected&&viewer===state.user?.uid)button.textContent=L('dealerProfileUnavailable');}
 finally{if(button.isConnected)button.disabled=false;}
}
function syncDetailFavorite(id){const button=$('detailLike');if(button){button.setAttribute('aria-pressed',String(state.favorites.includes(id)));button.dataset.favoriteId=id;}}
function syncQuickCompare(){
 document.querySelectorAll('[data-card-compare]').forEach(b=>b.setAttribute('aria-pressed',String(quickCompareIds.has(b.dataset.cardCompare))));
}
async function quickCompare(id,guard=()=>true,returnListing=null){
 if(quickCompareIds.has(id)){quickCompareIds.delete(id);quickCompareGeneration++;syncQuickCompare();return;}
 if(quickCompareIds.size>=4){toast(L('compareLimit'));return;}
 quickCompareIds.add(id);syncQuickCompare();
 if(quickCompareIds.size<2){toast(L('comparePick'));return;}
 const uid=state.user?.uid,view=state.view,generation=++quickCompareGeneration;
 try{
  const pair=await Promise.all([...quickCompareIds].map(value=>fetchListing(value,{fresh:!offlinePreview})));
  if(generation!==quickCompareGeneration||uid!==state.user?.uid||view!==state.view||!guard())return;
  if(pair.some(car=>!car||car.status!=='active'||(!offlinePreview&&isDemo(car))))throw Error('unavailable');
  luxUI.showComparison(pair);
  if(returnListing){const back=document.createElement('button');back.type='button';back.className='outline-btn detail-back';back.textContent=L('backToAd');back.addEventListener('click',()=>void openListing(returnListing,{fromHistory:true,fresh:!offlinePreview}));$('modalContent').prepend(back);}
 }catch{if(generation===quickCompareGeneration){quickCompareIds.delete(id);syncQuickCompare();toast(L('listingUnavailable'));}}
}
function carCard(car, {performance = false} = {}) {
 const evidence=cardEvidence(car,marketUI.homeData().notices);
 const badges = performance ? listingBadges(car) : [];
 return `<article class="car-card" data-open="${h(car.id)}" tabindex="0" aria-label="${h(car.title)}">
  ${cardGallery(car)}
  <div class="car-body">
   <div class="car-price-row">
    <strong class="car-price car-price-overview">${h(Number.isFinite(Number(car.price))&&Number(car.price)>0?displayPrice(car.price):X('noInfo'))}</strong>
    ${evidence.drop!==null?`<span class="card-reduction"><s>${h(displayPrice(evidence.drop))}</s> ${h(L('priceDrop'))}</span>`:''}
   </div>
   <h3 class="car-title">${h(car.title)}</h3>
   <div class="car-specs">
    ${Number(car.year)>0?`<span aria-label="${h(T('firstReg'))}">${h(car.year)}</span>`:''}${car.mileage!=null&&Number.isFinite(Number(car.mileage))&&Number(car.mileage)>=0?`<span>${number(car.mileage)} ${h(T('kmUnit'))}</span>`:''}
    ${Number(car.power) > 0 ? `<span>${number(car.power)} ${h(T('powerUnit'))}</span>` : ''}
    ${['petrol','diesel','hybrid','electric'].includes(car.fuel)?`<span>${h(T(car.fuel))}</span>`:''}${['manual','automatic'].includes(car.transmission)?`<span>${h(T(car.transmission))}</span>`:''}${['new','used'].includes(car.condition)?`<span>${h(T(car.condition==='new'?'conditionNew':'conditionUsed'))}</span>`:''}
   </div>
   <div class="car-location">${flag(car.country)} ${h(car.city)}, ${h(countryLabel(car.country))} · ${h(isDemo(car) ? F('previewOnly') : (['dealer','privateSeller'].includes(car.sellerType)?T(car.sellerType):X('noInfo')))}${Number.isFinite(car.distanceKm) ? ' · ' + h(number(car.distanceKm)) + ' ' + h(T('kmUnit')) : ''}</div>
   <div class="card-badges">${!isDemo(car)?`<span class="card-claims">${h(X('sellerClaims'))}</span>`:''}${car.sellerType==='dealer'&&!isDemo(car)&&car.uid&&car.uid!==state.user?.uid?`<button type="button" class="outline-btn card-dealer" data-card-dealer="${h(car.uid)}">${h(L('dealerProfile'))}</button>`:''}${evidence.recent?`<span class="card-new">${h(L('cardNewListing'))}</span>`:''}<span class="customs-badge">${h(customsLabel(car))}</span>
   ${badges.map(badge => `<span class="tuning-badge" title="${h(X('sellerClaims'))}">${h(L(badge))}</span>`).join('')}</div>
   <div class="card-action-row"><button type="button" class="outline-btn card-details">${icon('info')} ${h(T('vehicleDetails'))}</button>${car.status==='active'?`<button type="button" class="outline-btn card-compare" data-card-compare="${h(car.id)}" aria-pressed="${quickCompareIds.has(car.id)}">${icon('comparison')} ${h(X('compare'))}</button>`:''}</div>
  </div></article>`;
}

function skeletonCards(count = 4) {
 return '<div class="car-skeleton" aria-hidden="true"><div></div><span></span><span></span><span></span></div>'.repeat(count);
}
const aiModes={search:'aiSearch',facts:'aiFacts',equipment:'aiEquipment',compare:'aiEngineCompare',glossary:'aiGlossary',draft:'aiDraft',inspection:'aiInspection',decision:'aiDecision'};
const aiAdvice=new Set(['aiCheckService','aiCheckDrive','aiCheckEngine','aiCheckCosts','aiGlossaryPower','aiGlossaryBattery','aiGlossaryConsumption','aiGlossaryAWD']);
const aiFactsKeys=['make','model','engineName','equipmentText','fuel','transmission','body','condition','accidentStatus','warrantyStatus','price','year','mileage','power','engineCapacity','consumptionL100km','electricConsumptionKwh100km','batteryCapacityKwh','electricRangeKm'];
function aiFactText(facts,language){
 const label=k=>{const key=({year:'firstReg',warrantyStatus:'compareWarranty'})[k]||k;const v=releaseText(language,key);return v===key?tr(key,language):v;};
 return aiFactsKeys.filter(k=>typeof facts?.[k]==='string'||typeof facts?.[k]==='number'&&Number.isFinite(facts[k])).map(k=>{
  const v=facts[k];let display=String(v);
  if(k==='price')display=new Intl.NumberFormat(language==='cnr'?'sr-Latn':language,{style:'currency',currency:'EUR'}).format(v);
  else if(['fuel','transmission','body','condition'].includes(k))display=tr(v,language);
  else if(['accidentStatus','warrantyStatus'].includes(k))display=releaseText(language,({yes:'officialYes',no:'officialNo',unknown:'officialUnknown'})[v]||'officialUnknown');
  return label(k)+': '+display;
 }).join('\n');
}
function openLimbaAi(listingId=null){
 const uid=state.user?.uid;if(!uid||!state.user.emailVerified||!aiEnabled||state.user.isPreview||!state.fb)return toast(L('featureUnavailable'));
 modal('<h2 id="modalTitle" data-glyph="ai_assistant">Limba AI · '+h(L('aiTitle'))+'</h2><p>'+h(L('aiBounded'))+'</p><form id="limbaAiForm" class="form-stack"><label>'+h(L('aiTitle'))+'<select id="aiMode">'+Object.entries(aiModes).map(([k,v])=>'<option value="'+k+'" '+(k===(listingId?'facts':'search')?'selected':'')+'>'+h(L(v))+'</option>').join('')+'</select></label><label id="aiPromptRow"><span id="aiPromptLabel">'+h(L('aiPrompt'))+'</span><textarea id="aiPrompt" maxlength="400" rows="3"></textarea></label><label>'+h(L('aiLanguage'))+'<select id="aiLanguage">'+LANGS.map(([code])=>'<option value="'+h(code)+'" '+(code===state.locale?'selected':'')+'>'+h(code)+'</option>').join('')+'</select></label>'+(aiModelEnabled?'<label><input type="checkbox" id="aiConsent"> '+h(L('aiConsent'))+'</label>':'')+'<button class="primary-btn" type="submit">'+h(L('aiReview'))+'</button></form><div id="aiOutput" aria-live="polite"></div>');
 const form=$('limbaAiForm'),out=$('aiOutput'),mode=$('aiMode'),prompt=$('aiPrompt'),language=$('aiLanguage'),consent=$('aiConsent');
 let generation=0;
 const current=()=>form.isConnected&&state.user?.uid===uid&&aiEnabled;
 let sourceText='';
 const sourcePanel=document.createElement('section');sourcePanel.hidden=true;sourcePanel.innerHTML='<label>'+h(T('vehicleDescription'))+'<textarea rows="6" readonly></textarea></label><label><input type="checkbox"> '+h(L('aiTextConsent'))+'</label>';form.insertBefore(sourcePanel,form.querySelector('button'));
 const sourcePreview=sourcePanel.querySelector('textarea'),textConsent=sourcePanel.querySelector('input');
 const textMode=()=>['translate','improve'].includes(mode.value);
 if(listingId&&aiTextEnabled)void fetchListing(listingId,{fresh:true}).then(car=>{if(!current()||!aiTextEnabled||car?.uid!==uid||typeof car.description!=='string'||car.description.trim().length>1500||car.description.trim().length<15)return;sourceText=car.description.trim();sourcePreview.value=sourceText;for(const [value,label] of [['translate','aiTranslate'],['improve','aiImprove']]){const opt=document.createElement('option');opt.value=value;opt.textContent=L(label);mode.append(opt);}}).catch(()=>{});
 mode.onchange=()=>{generation++;out.replaceChildren();form.querySelector('button').disabled=false;$('aiPromptRow').hidden=!['search','facts'].includes(mode.value);$('aiPromptLabel').textContent=L(mode.value==='facts'?'aiQuestion':'aiPrompt');prompt.value='';sourcePanel.hidden=!textMode();textConsent.checked=false;if(consent){consent.checked=false;consent.disabled=mode.value!=='search';}};
 mode.onchange();
 form.onsubmit=async e=>{
  e.preventDefault();if(!current())return;
  const requestGeneration=++generation,selected=mode.value,lang=language.value,paid=selected==='search'&&aiModelEnabled&&consent?.checked===true;
  if(['draft','facts','equipment'].includes(selected)&&!listingId){out.textContent=L('aiChooseListing');return;}
  const compareIds=selected==='compare'?comparisonIds([...quickCompareIds]):[];
  if(selected==='compare'&&compareIds.length<2){out.textContent=L('aiPickCompare');return;}
  if(textMode()&&(!aiTextEnabled||!sourceText||!textConsent.checked)){out.textContent=L('aiTextConsent');return;}
  const button=form.querySelector('button');button.disabled=true;out.textContent=L('loading');
  try{
   if(textMode()){
    const response=await callSecureMarketplace('limbaAiText',{mode:selected,listingId,source:sourceText,locale:lang,consent:true});
    if(!current()||requestGeneration!==generation||!aiTextEnabled)return;
    if(response?.source!=='owner-listing-text'||response.mode!==selected||response.locale!==lang||response.reviewRequired!==true||typeof response.draft!=='string'||response.draft.length>2500)throw Error('invalid text result');
    out.replaceChildren();const warning=document.createElement('p');warning.textContent=releaseText(lang,'aiTextReview');const result=document.createElement('textarea');result.readOnly=true;result.rows=10;result.value=response.draft;result.setAttribute('aria-label',releaseText(lang,'aiTextReview'));out.append(warning,result);textConsent.checked=false;return;
   }
   const data=await callSecureMarketplace(paid?'limbaAiModel':'limbaAiAssist',{mode:selected,prompt:['search','facts'].includes(selected)?prompt.value:'',consent:paid,...(listingId&&!['search','compare','glossary'].includes(selected)?{listingId}:{}),...(selected==='compare'?{listingIds:compareIds}:{})});
   if(!current()||requestGeneration!==generation)return;
   if(data?.mode!==selected||data.source!=='limba-listings'||!Array.isArray(data.items)||data.items.length>12||!Array.isArray(data.advice)||data.advice.some(k=>!aiAdvice.has(k)))throw Error('invalid');
   out.replaceChildren();
   const p=value=>{const el=document.createElement('p');el.textContent=value;out.append(el);};
   const txt=k=>releaseText(lang,k);
   p(txt(selected==='glossary'?'aiGlossarySource':'aiSource'));if(selected==='search'){
    p(txt('aiPartial'));p(txt('aiSample'));
    const filters=normalizeStoredSearch({filters:data.filters}).filters;
    const known=['body','fuel','transmission','make','priceFrom','priceTo','mileageFrom','mileageTo','equipmentTerm','consumptionTo','electricConsumptionTo','batteryCapacityFrom','powerFrom','powerTo','capacityFrom','capacityTo'];
    if(!data.filters||Object.keys(data.filters).some(k=>!known.includes(k)||typeof data.filters[k]!=='string'||filters[k]!==data.filters[k]))throw Error('invalid filters');
    for(const key of known)if(filters[key])p((L(key)!==key?L(key):T(key))+' : '+filters[key]);
    if(Object.keys(data.filters).length){
     const apply=document.createElement('button');apply.className='outline-btn';apply.type='button';apply.textContent=txt('aiApply');
     apply.onclick=()=>{if(!current()||requestGeneration!==generation)return;state.filters={...blankFilters,...filters};renderInputs();searchChanged();closeModal({replaceHistory:true});showView('home');};out.append(apply);
    }
    if(!data.items.length)p(txt('aiNoResults'));
    for(const item of data.items){if(!/^[A-Za-z0-9_-]{1,128}$/.test(item.id))continue;const b=document.createElement('button');b.className='outline-btn';b.type='button';b.textContent=[item.facts?.make,item.facts?.model].filter(x=>typeof x==='string').join(' ')+' · '+(Number.isFinite(item.facts?.price)?price(item.facts.price):X('noInfo'));b.onclick=()=>{if(current()&&requestGeneration===generation)void openListing(item.id,{fresh:true,guard:()=>current()&&requestGeneration===generation});};out.append(b);}
   }else if(selected==='compare'){
    if(data.items.length!==compareIds.length||data.items.some((x,i)=>x.id!==compareIds[i]))throw Error('invalid comparison');
    for(const item of data.items){const heading=document.createElement('h3');heading.textContent=[item.facts?.make,item.facts?.model].filter(v=>typeof v==='string').join(' ');const facts=document.createElement('pre');facts.style.whiteSpace='pre-wrap';facts.textContent=aiFactText(item.facts,lang)||txt('aiNoFact');out.append(heading,facts);}
    for(const key of data.advice)p(txt(key));
   }else{
    const facts=aiFactText(data.facts,lang);if(facts){const pre=document.createElement(selected==='draft'?'textarea':'div');pre.style.whiteSpace='pre-wrap';if(selected==='draft'){pre.value=facts;pre.readOnly=true;pre.rows=8;pre.setAttribute('aria-label',txt('aiDraft'));}else pre.textContent=facts;out.append(pre);}
    if(!facts&&selected==='facts')p(txt('aiNoFact'));
    if(selected==='draft')p(txt('aiDraftReview'));
    for(const key of data.advice)p(txt(key));
   }
  }catch{if(current()&&requestGeneration===generation)out.textContent=L('featureUnavailable');}finally{if(current()&&requestGeneration===generation)button.disabled=false;}
 };
}
function renderProfile(){
 if(dashboardAccountSwitching||!$('profileName'))return;
 const user=state.user,real=Boolean(user&&!user.isPreview);
 const data=profileOverview(user,state.listings,state.favorites,state.searches,marketUI.homeData());
 $('profileName').textContent=data.name||L('profileGuest');
 $('profileEmail').textContent=data.email;
 $('profileVerification').textContent=user?(user.isPreview?F('previewNotSynced'):T(data.verified?'verifiedBadge':'notVerified')):'';
 const dealer=real?dealerUI.profileStatus():'';
 const dealerLabel=dealer==='privateSeller'?T(dealer):dealer?L(dealer):'';
 $('profileDealerStatus').textContent=dealerLabel;$('settingsDealerStatus').textContent=dealerLabel;
 $('settingsCatDealers').hidden=!real;
 let ai=$('profileAi');if(!ai){ai=document.createElement('button');ai.id='profileAi';ai.type='button';ai.className='outline-btn';$('profileDiscoverActions').append(ai);ai.onclick=()=>openLimbaAi();}ai.innerHTML=icon('ai_assistant')+'<span></span>';ai.querySelector('span').textContent='Limba AI · '+L('aiTitle');ai.hidden=!(real&&aiEnabled&&user.emailVerified);
 $('settingsPrivacyAccount').classList.toggle('hidden',!real);
 const admin=real&&profileRolesUid===user.uid&&profileAdminAllowed(profileRoles);
 $('settingsCatAdmin').hidden=!admin;if(!admin)$('settingsCatAdmin').open=false;
 $('profileLoadedNote').hidden=!user;
 for(const [id,count] of [['profileMineCount',data.own],['profileFavoritesCount',data.favorites],['profileSearchCount',data.searches],['profileNotificationCount',data.notifications]]){
  const el=$(id);el.hidden=!(Number.isInteger(count)&&count>0);el.textContent=el.hidden?'':number(count);
 }
 $('settingsCountrySummary').textContent=state.countries.map(countryLabel).join(' · ')||L('allCountries');
 $('accountSignInText').textContent=user?L('profileDetails'):T('login');
}
async function refreshProfileRoles(){
 const user=state.user;if(!user||user.isPreview||!user.emailVerified||!state.fb)return;
 const generation=++profileRoleGeneration,uid=user.uid;
 profileRoles=null;profileRolesUid=null;renderProfile();
 try{const roles=await callSecureMarketplace('getPrivacyRoles',{});if(generation===profileRoleGeneration&&state.user?.uid===uid){profileRoles=roles;profileRolesUid=uid;renderProfile();}}catch{/* no admin shortcut without server confirmation */}
}
function openSettingsCategory(id,focusId){
 showView('settings');const panel=$(id);if(panel&&!panel.hidden){panel.open=true;$(focusId)?.focus();}
}
function renderAll(){
 renderProfile();
 if($('detailLike')?.dataset.favoriteId)syncDetailFavorite($('detailLike').dataset.favoriteId);
 renderDashboard();
 const arr=filtered(), searching=marketplaceSearch.enabled;
 refreshInventoryOptions();refreshSmartSuggestions();
 const invalid=!showFilterValidation();
 const radiusUnavailable=Boolean(state.radius&&!searching);
 const pending = !invalid&&(searching ? marketplaceSearch.pending : listingLoad === 'loading');
 const failed = !invalid&&(searching ? marketplaceSearch.failed : listingLoad === 'failed');
 $('carGrid').setAttribute('aria-busy', String(pending));
 $('performanceGrid').setAttribute('aria-busy',String(state.view==='performance'&&pending));
 $('retryListings').classList.toggle('hidden', !failed || searching);
 renderCurrencyStatus();
 const focus=document.activeElement;
 const focusedGrid=$('carGrid').contains(focus)?focus.closest('[data-open]')?.dataset.open:null;
 const focusControl=focus.matches('[data-like]')?' [data-like]':focus.matches('.card-details')?' .card-details':'';
 const visible=searching?arr:localResultWindow(arr,localResultLimit);
 const nextCards=visible.length ? visible.map(car=>carCard(car)).join('') : pending ? skeletonCards() : '';
 if(lastResultMarkup!==nextCards){
  $('carGrid').innerHTML=nextCards;
  lastResultMarkup=nextCards;
  if(focusedGrid)$('carGrid').querySelector(`[data-open="${CSS.escape(focusedGrid)}"]${focusControl}`)?.focus({preventScroll:true});
 }
 $('emptyResults').classList.toggle('hidden',invalid||radiusUnavailable||arr.length!==0||pending||failed||marketplaceSearch.hasMore);
 const resultTotal=searchCountState({pending,failed,hasMore:searching&&marketplaceSearch.hasMore,limited:false})==='loaded'?L('loadedResults'):T('searchResultCount');
 const resultMessage=invalid?'':radiusUnavailable?'':arr.length||(!pending&&!failed)?`${number(arr.length)} ${resultTotal}`:'';
 if($('resultCount').textContent!==resultMessage)$('resultCount').textContent=resultMessage;
 const progressMessage=invalid?L('filterInvalid'):radiusUnavailable?L('featureUnavailable'):failed?L('searchLoadError'):pending?L('loading'):'';
 if($('searchProgress').textContent!==progressMessage)$('searchProgress').textContent=progressMessage;
 $('searchProgress').classList.toggle('hidden',!invalid&&!radiusUnavailable&&!pending&&!failed);
 $('loadMoreSearch').classList.toggle('hidden',invalid||radiusUnavailable||(searching?(!marketplaceSearch.hasMore&&!failed):arr.length<=localResultLimit));
 $('loadMoreSearch').disabled=pending;
 $('loadMoreSearch').textContent=L(failed?'retry':'loadMore');
 $('radiusControls').classList.toggle('hidden',!searching);
 const availableSellers=inventoryValues('sellerType',state.filters.make,state.filters.model);
 document.querySelectorAll('[data-seller-segment]').forEach(button=>{
  const value=button.dataset.sellerSegment;button.hidden=Boolean(value&&value!==state.filters.sellerType&&!availableSellers.includes(value));
  button.setAttribute('aria-pressed',String(value===state.filters.sellerType));
 });
 renderActiveFilters();
 const garagePool=offlinePreview?state.listings:[...favoriteCars.values()];
 const fav=garagePool.filter(x=>state.favorites.includes(x.id)&&x.category==='vehicles'&&x.status==='active');$('favoritesGrid').innerHTML=luxUI.garageCards(fav)+(!offlinePreview&&state.user&&!state.user.isPreview?state.favorites.filter(id=>!fav.some(car=>car.id===id)).map(id=>`<div class="market-listing-section"><p>${h(L('listingUnavailable'))} · ${h(id.slice(-8))}</p><button type="button" class="outline-btn" data-remove-unavailable="${h(id)}">${icon('delete')}${h(T('delete'))}</button></div>`).join(''):'');
 const mine=state.listings.filter(x=>state.user&&x.uid===state.user.uid&&x.category==='vehicles');
 $('mineGrid').innerHTML=mine.length?mine.map(x=>{
  const status=x.status||'active';
  const actions=['active','paused','sold'].filter(v=>v!==status).map(v=>'<button class="outline-btn" data-status="'+h(v)+'" data-status-id="'+h(x.id)+'">'+h(W('status'+v[0].toUpperCase()+v.slice(1)))+'</button>').join('');
  return '<div class="my-car-item">'+carCard(x)+'<div class="mine-actions"><span class="status-pill">'+h(W('statusLabel'))+': '+h(W('status'+status[0].toUpperCase()+status.slice(1)))+'</span><button class="outline-btn" data-edit="'+h(x.id)+'">'+h(W('editAd'))+'</button>'+(!x.isPreview&&state.firebaseReady&&x.images?.length>1?'<button class="outline-btn" data-reorder="'+h(x.id)+'">'+h(state.locale==='de'?'Fotos sortieren':'Reorder photos')+'</button>':'')+(!x.isPreview&&photoReplacementEnabled&&state.firebaseReady&&x.images?.length?'<button class="outline-btn" data-replace-photo="'+h(x.id)+'">'+h(W('listingPhotos'))+'</button>':'')+actions+'<button class="outline-btn" data-delete="'+h(x.id)+'">'+h(T('removeAd'))+'</button></div></div>';
 }).join(''):`<div class="empty-panel"><h3>${h(T('noOwnCars'))}</h3></div>`;
 renderSearchCountries();renderSavedSearches();
 luxUI.render();
 syncQuickCompare();
 if (state.view === 'performance') {
  if (pending && !$('performanceGrid').querySelector('[data-open]')) $('performanceGrid').innerHTML = skeletonCards();
  $('loadMorePerformance').classList.toggle('hidden', searching ? (!marketplaceSearch.hasMore && !failed) : arr.filter(car=>car.performance===true||String(car.modelExtension||'').trim()||String(car.modificationNotes||'').trim()).length<=localResultLimit);
  $('loadMorePerformance').textContent=L(failed?'retry':'loadMore');
  $('loadMorePerformance').disabled=pending;
 }
 renderSwipe(pending);
 restoreSearchAnchor()}
function renderSavedSearches(){
 const saved=state.searches.map((item,index)=>`<div class="saved-search-row">
 <span>${h(item.name||T('yourSavedSearch'))}</span><button type="button" data-apply="${index}">${h(T('repeatSearch'))}</button>
 ${marketUI.savedAlertButton(item,index)}
 <button type="button" data-drop="${index}" aria-label="${h(T('delete'))}">${icon('close')}</button></div>`);
 const orphaned=state.user?.emailVerified?marketUI.orphanedAlerts().map((item,index)=>`<div class="saved-search-row">
 <span>${h(item.name||T('yourSavedSearch'))}</span>${marketUI.savedAlertButton(item,index,true)}</div>`):[];
 $('savedSearchesList').innerHTML=`<p class="muted-copy"><strong>Limba Radar</strong> · ${h(L(state.radarDigestEnabled?'radarDigestIntro':'radarIntro'))}</p>`+([...saved,...orphaned].join('')||`<p class="muted-copy">${h(T('noSearches'))}</p>`);
}
function searchFilterTitle(key){
 if(key==='equipmentTerm')return L('equipmentText');if(smartSpecRanges[key]){const [field,,,direction]=smartSpecRanges[key];return (direction==='min'?'≥ ':'≤ ')+L(field);}
 const translated=S(key);
 return translated!==key?translated:T(key==='keyword'?'searchTerms':key);
}
function renderActiveFilters(){
 const filterOptions=['fuel','transmission','body','sellerType'];
 const chips=Object.entries(state.filters).filter(([,value])=>String(value).trim()).map(([key,value])=>({
  key, label:`${searchFilterTitle(key)} · ${filterOptions.includes(key)?T(value):String(value)}`
 }));
 for(const code of new Set(state.countries))chips.push({key:'country:'+code,label:flag(code)+' '+countryLabel(code)});
 if(state.radius)chips.push({key:'radius',label:`${state.radiusName||L('radiusDistance')} · ${state.radius.km} km`});
 const count=activeFilterCount(state.filters,state.countries,state.radius);
 $('resultFilter').textContent=count?`${L('filters')} (${count})`:L('filters');
 $('advancedFilterCount').textContent=count?number(count):'';
 document.querySelectorAll('[data-filter-group]').forEach(group=>{const n=[...group.querySelectorAll('input[id],select[id]')].filter(el=>String(state.filters[el.id]||'').trim()).length;group.querySelector('.filter-group-count').textContent=n?number(n):'';});

 const container=$('activeFilters');
 container.setAttribute('aria-label',L('activeFilters'));
 container.classList.toggle('hidden',!chips.length);
 const markup=chips.map(({key,label})=>`<button type="button" data-filter-remove="${h(key)}"
  aria-label="${h(L('removeFilter')+': '+label)}">${h(label)}<span aria-hidden="true">×</span></button>`).join('');
 if(container.innerHTML!==markup){const focused=container.contains(document.activeElement)?document.activeElement.dataset.filterRemove:null;container.innerHTML=markup;if(focused)container.querySelector(`[data-filter-remove="${CSS.escape(focused)}"]`)?.focus({preventScroll:true});}
}
function renderSearchCountries(){
 const label=state.countries.length?(state.countries.length<=2?state.countries.map(code=>flag(code)+' '+countryLabel(code)).join(', '):state.countries.length+' '+L('filterCountry')):L('allCountries');
 $('searchCountryToggle').innerHTML='<span>'+h(label)+'</span>';
 $('searchCountryToggle').setAttribute('aria-label',L('filterCountry')+': '+label);
 const quick=$('countryQuick');
 const focused=quick.contains(document.activeElement)?document.activeElement.dataset.countryQuick:null;
 const order=['AL','RS','HR','BA','ME','SI','GR','BG','RO','TR'];
 quick.setAttribute('aria-label',L('filterCountry'));
 quick.innerHTML=order.map(code=>`<button type="button" data-country-quick="${code}" aria-pressed="${state.countries.includes(code)}"><span>${flag(code)} ${h(countryLabel(code))}</span></button>`).join('');
 if(focused)quick.querySelector(`[data-country-quick="${CSS.escape(focused)}"]`)?.focus({preventScroll:true});
 $('quickAllCountries').setAttribute('aria-pressed',String(!state.countries.length));
 if(!$('searchCountryPanel').open)renderCountryChoices();
}
function renderCountryChoices(){
 $('countryChoices').innerHTML=COUNTRIES.map(([code,emoji])=>`<label class="country-choice">
  <input type="checkbox" value="${code}" ${state.countries.includes(code)?'checked':''}><span>${emoji} ${h(countryLabel(code))}</span>
 </label>`).join('');
}
function openSearchCountries(trigger){
 const dialog=$('searchCountryPanel');
 if(dialog.open)return;
 renderCountryChoices();
 trigger.setAttribute('aria-expanded','true');
 dialog.showModal();
}
function closeSearchCountries(){
 const dialog=$('searchCountryPanel');
 if(dialog.open)dialog.close();
 for(const id of ['searchCountryToggle','resultCountries','settingsCountries'])$(id).setAttribute('aria-expanded','false');
}
function closeAccountMenu(){
 if($('accountMenu').contains(document.activeElement))$('loginBtn').focus({preventScroll:true});
 $('accountMenu').classList.add('hidden');$('loginBtn').setAttribute('aria-expanded','false');
}
function toggleAccountMenu(){
 const opening=$('accountMenu').classList.contains('hidden');
 $('accountMenu').classList.toggle('hidden',!opening);$('loginBtn').setAttribute('aria-expanded',String(opening));
 if(opening)$('accountOpenBtn').focus();
}
function navigateAccountMenu(event){
 const trigger=event.currentTarget===$('loginBtn');
 if(trigger){
  if(!['ArrowDown','ArrowUp'].includes(event.key))return;
  if($('accountMenu').classList.contains('hidden'))toggleAccountMenu();
 }
 const menu=$('accountMenu');
 const items=[...menu.querySelectorAll('[role="menuitem"]')].filter(item=>!item.disabled&&item.getClientRects().length);
 if(!items.length)return;
 const index=items.indexOf(document.activeElement);
 const positions={Home:0,End:items.length-1,ArrowDown:(index+1)%items.length,ArrowUp:(index+items.length-1)%items.length};
 if(!Object.hasOwn(positions,event.key))return;
 event.preventDefault();
 const next=trigger?(event.key==='ArrowUp'?items.length-1:0):positions[event.key];
 items[next].focus();
}
function rememberSearchAnchor(){
 if(state.view!=='home'||$('homeView').classList.contains('hidden'))return;
 const top=$('siteHeader').getBoundingClientRect().bottom;
 const card=[...$('carGrid').children].find(element=>element.getBoundingClientRect().bottom>top);
 searchAnchor={id:card?.dataset.open,offset:card?.getBoundingClientRect().top,y:scrollY};
}
function restoreSearchAnchor(){
 if(!restoreAnchorPending||state.view!=='home'||!searchAnchor||marketplaceSearch.pending)return;
 restoreAnchorPending=false;
 requestAnimationFrame(()=>{
  if(state.view!=='home'||!searchAnchor)return;
  const card=searchAnchor.id&&$('carGrid').querySelector(`[data-open="${CSS.escape(searchAnchor.id)}"]`);
  window.scrollTo({top:card?scrollY+card.getBoundingClientRect().top-searchAnchor.offset:searchAnchor.y,behavior:'instant'});
 });
}
function renderHeaderSection(){
 const labels={dashboard:L('homeNav'),home:T('carsNav'),swipe:'Limba Drive',performance:X('performance'),favorites:X('garage'),
  mine:T('myAds'),settings:T('settings'),account:L('accountNav')};
 $('brandMobileSection').textContent=labels[state.view];
}
// Read the current media query at the interaction boundary, not only at startup.
const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function animateViewEntrance(node){
 if(!node||reducedMotion()||typeof node.animate!=='function')return;
 node.getAnimations().filter(animation=>animation.id==='limba-entrance').forEach(animation=>animation.cancel());
 const animation=node.animate([{opacity:.92},{opacity:1}],{duration:160,easing:'ease-out'});
 animation.id='limba-entrance';
}
let mobileSearchSelected=false;
function showView(view,{fromHistory=false,searchTab=false}={}){
 closeAccountMenu();closeSearchCountries();
 const views=['dashboard','home','swipe','favorites','performance','mine','settings','account'];if(!views.includes(view))return;
 const changed=state.view!==view;
 if(changed&&state.view==='home')rememberSearchAnchor();
 if(changed&&view==='settings')document.querySelectorAll('#settingsView details.settings-category').forEach(panel=>panel.open=false);
 if(changed&&view==='home')restoreAnchorPending=true;
 if(changed&&!fromHistory)history.pushState({lumaView:view,lumaSearchTab:view==='home'},'',location.pathname+location.search);
 state.view=view;
 mobileSearchSelected=view==='home';
 renderHeaderSection();
 views.forEach(v=>$(v==='home'?'homeView':`${v}View`).classList.toggle('hidden',v!==view));
 if(changed){const active=$(view==='home'?'homeView':`${view}View`);animateViewEntrance(active);if(document.activeElement?.closest('.hidden'))$('mainContent').focus({preventScroll:true});}
 document.querySelectorAll('.nav-link,.mobile-nav [data-view]').forEach(b=>{
  const active=(b.dataset.view===view&&!(b.closest('.mobile-nav')&&view==='home'&&mobileSearchSelected))||(b.dataset.view==='account'&&['mine','favorites','settings'].includes(view));
  b.classList.toggle('is-active',active);
  if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 });
 $('navSearch').classList.toggle('is-active',mobileSearchSelected);
 if(mobileSearchSelected)$('navSearch').setAttribute('aria-current','page');else $('navSearch').removeAttribute('aria-current');
 document.body.style.overflow=view==='swipe'?'hidden':'';
 if(view!=='swipe')hideTutorial();
 if(changed&&view!=='home')window.scrollTo({top:0,behavior:'instant'});
 if(changed&&view==='swipe') tutorialOffered=false;
 if(changed&&view==='favorites'&&state.fb){favoriteCars.clear();void hydrateFavorites(accountLoad,{refresh:true});}
 renderAll();
 if(changed&&['settings','account'].includes(view))void refreshProfileRoles();
}
let tutorialOffered = false;
function showTutorial() {
 tutorialOffered = true;
 $('swipeTutorial').classList.remove('hidden');
 $('swipeActions').inert = true;
 $('drivePhotoControls').inert=true;$('driveRecControls').inert=true;
 $('swipeCard').inert = true;
 $('swipeDone').focus();
}
function dismissTutorial() {
 hideTutorial();
 state.swipeSeen = true;
 persist('swipeSeen', true);
}
function hideTutorial() {
 const wasOpen = !$('swipeTutorial').classList.contains('hidden');
 $('swipeTutorial').classList.add('hidden');
 $('swipeCard').inert = false;
 $('swipeActions').inert = false;
 $('drivePhotoControls').inert=false;$('driveRecControls').inert=false;
 if (wasOpen && state.view === 'swipe') $('swipeCard').focus({preventScroll:true});
}
function driveOwner(){return state.user?.uid&&!state.user.isPreview?state.user.uid:null;}
function drivePrefs(uid=driveOwner()){const raw=uid?restore('user:'+uid+':drivePreferences',{}):{};const clean=normalizeDrivePrefs(raw);if(uid&&JSON.stringify(raw.history||[])!==JSON.stringify(clean.history))try{persistClientValue(window.localStorage,'user:'+uid+':drivePreferences',clean);}catch{}return clean;}
function activeDrivePrefs(){return driveEnabled?drivePrefs():normalizeDrivePrefs({});}
function storeDrivePrefs(uid,prefs){if(!uid||driveOwner()!==uid)return false;try{return persistClientValue(window.localStorage,'user:'+uid+':drivePreferences',normalizeDrivePrefs(prefs));}catch{return false;}}
function resetDriveSession(){driveOrder=[];driveUndo=[];driveRows=new Map();driveCurrentId=null;driveContext='';state.swipeIndex=0;advanceSwipeAfterPage=false;}
function recordDrive(car,kind){const uid=driveOwner();if(!uid||!driveEnabled)return;const p=drivePrefs(uid);if(p.swipes&&driveReal(car))storeDrivePrefs(uid,driveRecord(p,car,kind));}
function rankDrive(pool){return driveRank(pool,{prefs:activeDrivePrefs(),favorites:state.favorites,searches:state.searches,references:[...favoriteCars.values(),...pool]});}
function driveCandidates(){
 const pool=filtered();if(!driveEnabled||offlinePreview){driveRows=new Map();return pool;}
 const p=activeDrivePrefs();const context=JSON.stringify([driveOwner(),state.filters,state.countries,state.radius,state.sort,p.favorites,p.searches,p.swipes]);
 if(context!==driveContext){resetDriveSession();driveContext=context;}
 const ranked=rankDrive(pool);driveRows=new Map(ranked.map(x=>[x.car.id,x]));
 driveOrder=driveDeck(driveOrder,ranked.map(x=>x.car.id));
 const byId=new Map(ranked.map(x=>[x.car.id,x.car]));
 return driveOrder.map(id=>byId.get(id)).filter(Boolean);
}
function driveReset(uid){
 if(!storeDrivePrefs(uid,{}))return toast(L('featureUnavailable'));
 resetDriveSession();toast(L('driveResetDone'));renderAll();
}
function driveSettings(){
 const uid=driveOwner();if(!uid||!driveEnabled)return;
 const p=drivePrefs(uid);
 modal('<h2 id="modalTitle" data-glyph="drive">'+h(L('driveSettings'))+'</h2><p>'+h(L('driveConsent'))+'</p><p>'+h(L('driveHistory'))+'</p><p>'+h(L('driveNoPaid'))+'</p><div id="driveSettingsForm" class="form-stack">'+[['favorites','driveFavorites'],['searches','driveSearches'],['swipes','driveSwipes']].map(([k,l])=>'<label><input type="checkbox" data-drive-consent="'+k+'" '+(p[k]?'checked':'')+'> '+h(L(l))+'</label>').join('')+'<button type="button" class="outline-btn" id="driveReset">'+icon('undo')+' '+h(L('driveReset'))+'</button></div>');
 const form=$('driveSettingsForm');
 form.querySelectorAll('[data-drive-consent]').forEach(control=>control.onchange=()=>{
  if(!form.isConnected||driveOwner()!==uid||!driveEnabled)return;
  const next=drivePrefs(uid);next[control.dataset.driveConsent]=control.checked;
  if(!storeDrivePrefs(uid,next)){control.checked=!control.checked;toast(L('featureUnavailable'));return;}
  resetDriveSession();renderAll();
 });
 $('driveReset').onclick=()=>{if(form.isConnected&&driveOwner()===uid&&driveEnabled){driveReset(uid);form.querySelectorAll('input').forEach(c=>c.checked=false);}};
}
function driveMoveTo(arr,target,kind='skip'){
 const current=arr[state.swipeIndex];if(!current||!arr[target]||target===state.swipeIndex)return;
 if(driveEnabled){
  driveUndo.push({id:current.id,history:activeDrivePrefs().history});if(driveUndo.length>20)driveUndo.shift();
  recordDrive(current,kind);
 }
 driveCurrentId=arr[target].id;state.swipeIndex=target;renderSwipe();
}
function undoDrive(){
 if(!driveEnabled)return;
 const arr=driveCandidates();
 while(driveUndo.length){
  const last=driveUndo.pop(),index=arr.findIndex(c=>c.id===last.id);
  if(index<0)continue;
  const uid=driveOwner(),p=activeDrivePrefs();if(uid&&p.swipes){const old=last.history.find(x=>x.id===last.id);storeDrivePrefs(uid,{...p,history:[...(old?[old]:[]),...p.history.filter(x=>x.id!==last.id)]});}
  advanceSwipeAfterPage=false;driveCurrentId=last.id;state.swipeIndex=index;renderSwipe();return;
 }
 renderSwipe();
}
function renderSwipe(pending = marketplaceSearch.pending) {
 if (state.view !== 'swipe') return;
 const cars = driveCandidates();
 const controls=$('driveRecControls');controls.classList.toggle('hidden',!driveEnabled);$('driveSettingsButton').classList.toggle('hidden',!driveOwner());$('driveSettingsButton').textContent=L('driveSettings');$('driveUndoButton').textContent=L('driveUndo');$('driveUndoButton').disabled=!driveUndo.length;
 if(driveEnabled&&driveCurrentId){const index=cars.findIndex(c=>c.id===driveCurrentId);if(index>=0)state.swipeIndex=index;else{driveCurrentId=null;state.swipeIndex=0;}}
 $('swipeActions').classList.toggle('hidden', !cars.length);
 $('drivePhotoControls').classList.toggle('hidden',!cars.length);
 $('swipeHelp').disabled = !cars.length;
 if (!cars.length) {
  hideTutorial();
  $('swipeCard').innerHTML = `<div class="swipe-status">${h(pending ? L('loading') : marketplaceSearch.failed?L('searchLoadError'):marketplaceSearch.hasMore?L('loadedResults'):T('emptyCars'))}${!pending&&(marketplaceSearch.hasMore||marketplaceSearch.failed)?`<button type="button" id="swipeLoadMore" class="primary-btn">${h(L(marketplaceSearch.failed?'retry':'loadMore'))}</button>`:''}</div>`;
  $('swipeLoadMore')?.addEventListener('click',event=>{event.stopPropagation();marketplaceSearch.more()});
  return;
 }
 if (advanceSwipeAfterPage && !pending) {
  if (cars.length > state.swipeIndex + 1) {if(driveEnabled){const before=cars[state.swipeIndex];driveUndo.push({id:before.id,history:activeDrivePrefs().history});if(driveUndo.length>20)driveUndo.shift();recordDrive(before,'skip');}state.swipeIndex++;}
  advanceSwipeAfterPage = false;
 }
 state.swipeIndex = ((state.swipeIndex % cars.length) + cars.length) % cars.length;
 const car = cars[state.swipeIndex];
 driveCurrentId=car.id;
 const recommendation=driveRows.get(car.id);const reasons=recommendation?.reasons||[];
 const explanation=driveEnabled&&driveReal(car)?'<p class="drive-reason">'+h(recommendation?.seen?L('driveSeen')+' · ':'')+h(reasons.length?reasons.map(L).join(' · '):L('driveReasonNeutral'))+'</p>':'';
 const photos=cardPhotoUrls(car,v=>v==='assets/limba/icons/car.png'?'':safeURL(v));
 if(drivePhotoId!==car.id){drivePhotoId=car.id;drivePhotoIndex=0;}
 drivePhotoIndex=Math.min(drivePhotoIndex,Math.max(0,photos.length-1));
 $('drivePhotoControls').innerHTML=(photos.length>1?'<button type="button" data-drive-step="-1" aria-label="'+h(L('prevPhoto'))+'">'+icon('arrow_left')+'</button>':'')+(photos.length?'<span role="status">'+h(L('photoNumber'))+' '+(drivePhotoIndex+1)+' / '+photos.length+'</span>':'')+(photos.length>1?'<button type="button" data-drive-step="1" aria-label="'+h(L('nextPhoto'))+'">'+icon('arrow_right')+'</button>':'');
 if(car.status==='active'&&!isDemo(car))$('drivePhotoControls').insertAdjacentHTML('beforeend','<button type="button" data-card-compare="'+h(car.id)+'" aria-pressed="'+String(quickCompareIds.has(car.id))+'" aria-label="'+h(X('compare'))+'">'+icon('comparison')+'</button>');
 $('drivePhotoControls').querySelectorAll('[data-drive-step]').forEach(b=>b.onclick=()=>{drivePhotoIndex=(drivePhotoIndex+Number(b.dataset.driveStep)+photos.length)%photos.length;renderSwipe();$('drivePhotoControls').querySelector('[data-drive-step="'+b.dataset.driveStep+'"]')?.focus({preventScroll:true});});
 $('swipeCard').innerHTML = `<img src="${h(photos[drivePhotoIndex] || 'assets/limba/icons/car.png')}" alt="${h(car.title)}" draggable="false">
  <div class="swipe-shade"></div><div class="swipe-details"><span class="swipe-demo-badge">${h(isDemo(car) ? F('previewOnly') : T('carsNav'))} · ${state.swipeIndex + 1}/${cars.length}</span>
  <h2>${h(car.title)}</h2><strong>${h(displayPrice(car.price))}</strong><p>${flag(car.country)} ${h(car.city)} · ${number(car.mileage)} ${h(T('kmUnit'))} · ${h(car.year)}</p>${explanation}</div>`;
 const liked = state.favorites.includes(car.id);
 const favorite = $('swipeFavorite');
 favorite.classList.toggle('active', liked);
 favorite.setAttribute('aria-pressed', String(liked));
 if (!tutorialOffered && !state.swipeSeen && $('modal').classList.contains('hidden')) showTutorial();
}
function swipeAction(dir){
 const arr=driveCandidates();if(!arr.length)return;
 const x=arr[state.swipeIndex];
 if(dir==='right'||dir==='up'){const uid=state.user?.uid;return openListing(x.id,{focusSpecs:dir==='up',guard:()=>state.user?.uid===uid&&state.view==='swipe'});}
 if(dir==='left'){
  if(state.swipeIndex===arr.length-1){
   if(marketplaceSearch.hasMore&&!marketplaceSearch.pending){
    advanceSwipeAfterPage=true;
    marketplaceSearch.more();
   } else if(!marketplaceSearch.pending) toast(D('onlyCar'));
   return;
  }
  return driveMoveTo(arr,state.swipeIndex+1,'skip');
 }
 if(dir==='down'){
  const n=driveEnabled?arr.map((z,i)=>({i,score:driveSimilarity(x,z),seen:driveRows.get(z.id)?.seen})).filter(v=>v.score>=3).sort((a,b)=>Number(a.seen)-Number(b.seen)||b.score-a.score||a.i-b.i)[0]?.i??-1:arr.findIndex((z,i)=>i!==state.swipeIndex&&z.make===x.make);
  if(n<0){toast(D('noSimilar'));return}
  if(driveEnabled)toast(L('driveSimilarReason'));
  return driveMoveTo(arr,n,'interest');
 }
 renderSwipe()
}
let modalReturnFocus=null,detailModalOpening=false,listingWizard=null;
function setModalBackgroundInert(value){
 document.querySelectorAll('#siteHeader,main,.site-footer,.mobile-nav,#skipToMain').forEach(node=>node.inert=value);
}
function modal(content){
 const wasClosed=$('modal').classList.contains('hidden');
 marketUI.stopPanel();$('modal').querySelector('.modal-panel').classList.remove('market-detail');
 listingWizard?.destroy();listingWizard=null;
 if(wasClosed)modalReturnFocus=$('accountMenu').contains(document.activeElement)?$('loginBtn'):document.activeElement;
 const body=$('modalContent');
 body.innerHTML=content;
 const title=body.querySelector('#modalTitle[data-glyph]');
 if(title)title.insertAdjacentHTML('afterbegin',icon(title.dataset.glyph));
 $('modal').classList.remove('hidden');$('modal').querySelector('.modal-panel').scrollTop=0;$('modalClose').focus();setModalBackgroundInert(true);
 if(wasClosed)animateViewEntrance($('modal').querySelector('.modal-panel'));
 if(wasClosed&&!detailModalOpening)history.pushState({lumaView:state.view,lumaSearchTab:mobileSearchSelected,lumaModal:true},'',location.pathname+location.search);
}
function closeModal({fromHistory=false,replaceHistory=false}={}){
 marketUI.stopPanel();
 const wasOpen=!$('modal').classList.contains('hidden');
 if(wasOpen&&pendingContact)clearContact();
 listingWizard?.destroy();listingWizard=null;
 $('modal').classList.add('hidden');setModalBackgroundInert(false);$('modalContent').innerHTML='';sellCatalogChooser?.destroy();sellCatalogChooser=null;
 if(wasOpen){const target=modalReturnFocus?.isConnected&&modalReturnFocus.getClientRects().length?modalReturnFocus:(state.view==='swipe'?$('swipeCard'):$('mainContent'));try{target?.focus?.({preventScroll:true})}catch{}modalReturnFocus=null}
 if(wasOpen&&!fromHistory&&(history.state?.lumaDetail||history.state?.lumaModal)){
  if(replaceHistory)history.replaceState({lumaView:state.view,lumaSearchTab:mobileSearchSelected},'',location.pathname+location.search);
  else history.back();
 }
}
const detailPair=(name,val)=>`<div><small>${h(F(name)!==name?F(name):T(name)!==name?T(name):S(name))}</small><strong>${h(val)}</strong></div>`;
function showDetails(id,{focusSpecs=false,fromHistory=false,listing=null}={}){const x=listing||state.listings.find(v=>v.id===id);if(!x)return;state.photoIndex=0;const returnTo=state.view;
 if(!fromHistory)rememberSearchAnchor();
 const caps=detailCapabilities(x,state.user?.uid,{preview:isDemo(x)});
 const photos=detailPhotoEntries(x,v=>v==='assets/limba/icons/car.png'?'':safeURL(v));
 const images=photos.length?photos.map(({src,slot})=>({src,detail:listingPhotoDetail(x,slot)})):[{src:'assets/limba/icons/car.png',detail:null}];
 const src=images[0].src;
 const legacyEmail=caps.message&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x.contactEmail||'');
 const evidence=cardEvidence(x,marketUI.homeData().notices);
 const known=(k,v,unit='',min=0,max=Number.MAX_SAFE_INTEGER)=>detailKnownNumber(v,min,max)!==null?detailPair(k,(k==='firstReg'?String(v):number(v))+unit):'';
 const word=(key,value)=>typeof value==='string'&&value.trim()?detailPair(key,value.trim()):'';
 const choice=(key,value,allowed)=>allowed.includes(value)?detailPair(key,T(value)):'';
 const seller=['dealer','privateSeller'].includes(x.sellerType)?T(x.sellerType):X('noInfo');
 const status=x.status==='active'||isDemo(x);
 const extraSpecs=Object.values(smartSpecRanges).flatMap(([field,min,max])=>typeof x[field]==='number'&&x[field]>=min&&x[field]<=max?[`<div><small>${h(L(field))}</small><strong>${h(x[field])}</strong></div>`]:[]).join('')+(typeof x.equipmentText==='string'&&x.equipmentText.trim()?`<div><small>${h(L('equipmentText'))}</small><strong>${h(x.equipmentText)}</strong></div>`:'');
 const specs=(['yes','no'].includes(x.warrantyStatus)?`<div><small>${h(L('compareWarranty'))} · ${h(X('sellerClaims'))}</small><strong>${h(L(x.warrantyStatus==='yes'?'officialYes':'officialNo'))}</strong></div>`:'')+extraSpecs+word('make',x.make)+word('model',x.model)+word('modelExtension',x.modelExtension)+known('firstReg',x.year,'',1950,2100)+word('engineName',x.engineName)+known('power',x.power,' '+T('powerUnit'),1,2000)+known('engineCapacity',x.engineCapacity,' cm³',1,12000)+choice('fuel',x.fuel,['petrol','diesel','hybrid','electric'])+choice('transmission',x.transmission,['manual','automatic'])+choice('body',x.body,['suv','sedan','wagon','hatchback','coupe'])+(isSample(x)?detailPair('color',D('black'))+detailPair('engine','VR38DETT · 3.8 l V6 Bi-Turbo')+detailPair('drive',D('awd'))+detailPair('seats',D('fourSeats')):'');
 const historyFacts=known('mileage',x.mileage,' '+T('kmUnit'),0,1500000)+(['new','used'].includes(x.condition)?detailPair('carCondition',T(x.condition==='new'?'conditionNew':'conditionUsed')):'')+detailPair('accidentHistory',F(x.accidentStatus==='yes'?'accidentYes':x.accidentStatus==='no'?'accidentNo':'accidentUnknown'))+word('conditionShort',x.conditionNote);
 const section=(id,title,body)=>`<section class="detail-section" id="${id}" aria-labelledby="${id}Title"><h3 id="${id}Title" tabindex="-1">${h(title)}</h3>${body}</section>`;
 const contactBar=`<div class="detail-contact-bar detail-floating-actions" role="group" aria-label="${h(T('vehicleDetails'))}">
 ${caps.message?`<button class="primary-btn" id="detailContact" type="button">${icon('messages')} ${h(L('sellerMessage'))}</button>`:''}
 ${status?`<button class="outline-btn" id="detailLike" type="button" aria-pressed="${state.favorites.includes(x.id)}">${icon('heart')} ${h(T('saveFavourites'))}</button>`:''}
 ${aiEnabled&&state.user?.emailVerified&&!isDemo(x)&&['active','paused'].includes(x.status)?`<button class="outline-btn" type="button" data-limba-ai="${h(x.id)}">Limba AI</button>`:''}${caps.compare?`<button class="outline-btn" id="detailCompare" type="button" data-card-compare="${h(x.id)}" aria-pressed="${quickCompareIds.has(x.id)}">${icon('comparison')} ${h(X('compare'))}</button>`:''}
 ${caps.share||isDemo(x)?`<button class="outline-btn" id="detailShare" type="button">${icon('share')} ${h(T('shareCar'))}</button>`:''}</div>`;
 const gallery=`<figure class="detail-gallery"><div class="detail-photo-stage"><img class="details-image" id="detailImage" src="${h(src)}" alt="${h(x.title)}" draggable="false"/>
 ${photos.length?`<span id="detailPhotoPosition" class="card-photo-count" role="status" aria-live="polite">${h(L('photoNumber'))} 1 / ${photos.length}</span>`:''}</div>
 <figcaption class="detail-photo-caption" id="detailPhotoCaption" aria-live="polite"></figcaption>
 <div class="detail-actions" id="photoControls"><button class="outline-btn" id="photoPrev" type="button" aria-label="${h(L('prevPhoto'))}">${icon('arrow_left')}</button><button class="outline-btn" id="photoNext" type="button" aria-label="${h(L('nextPhoto'))}">${icon('arrow_right')}</button></div>
 ${images.length>1?`<div class="detail-thumbnails">${images.map((image,index)=>`<button type="button" data-photo-index="${index}" aria-current="${index===0}" aria-label="${h(L('photoNumber')+' '+(index+1))}"><img loading="lazy" src="${h(image.src)}" alt="">${image.detail?`<span>${h(marketUI.photoSummary(image.detail))}</span>`:''}</button>`).join('')}</div>`:''}</figure>`;
 const overview=`<div class="detail-head"><div><h2 id="modalTitle" data-glyph="car">${h(x.title)}</h2><p>${x.country?flag(x.country):''} ${h([x.city,x.country?countryLabel(x.country):''].filter(Boolean).join(', '))} · ${h(seller)}</p></div><div class="detail-price">${h(detailKnownNumber(x.price,1)!==null?displayPrice(x.price):X('noInfo'))}${evidence.drop!==null?`<small class="card-reduction"><s>${h(displayPrice(evidence.drop))}</s> ${h(L('priceDrop'))}</small>`:''}</div></div>
 ${evidence.recent?`<span class="card-new">${h(L('cardNewListing'))}</span>`:''}
 ${isDemo(x)?`<p class="sample-note">${h(F('previewOnly'))}</p>`:''}
 <div class="detail-summary">${known('firstReg',x.year,'',1950,2100)}${known('mileage',x.mileage,' '+T('kmUnit'),0,1500000)}${known('power',x.power,' '+T('powerUnit'),1,2000)}</div>`;
 const nav=[['detailOverview',L('detailOverview')],['detailSpecs',T('technicalData')],['detailHistory',L('detailConditionHistory')],['detailSeller',L('detailSeller')]];
 detailModalOpening=true;
 modal(`<button type="button" class="detail-back outline-btn" id="detailBack">${icon('arrow_left')} ${h(D(returnTo==='swipe'?'backToSwipe':'backToListing'))}</button>
 <div class="detail-overview" id="detailOverview">${overview}${gallery}</div>
 <nav class="detail-section-nav" aria-label="${h(T('vehicleDetails'))}">${nav.map(([id,label])=>`<button type="button" class="outline-btn" data-detail-section="${id}">${h(label)}</button>`).join('')}</nav>
 ${section('detailSpecs',T('technicalData'),`<div id="specsHeading" class="spec-table">${specs||h(X('noInfo'))}</div>${marketUI.batteryReport(x)}`)}
 ${section('detailHistory',L('detailConditionHistory'),`<div class="spec-table">${historyFacts}</div>${luxUI.passport(x)}${!isDemo(x)&&state.user?.emailVerified?'<button class="outline-btn" type="button" id="vehiclePassPlus">'+icon('vehicle_pass')+' Limba Vehicle Pass+</button><div id="vehiclePassPanel" class="form-stack"></div>':''}${isDemo(x)?'':`<section class="market-listing-section"><h3>${h(L('priceHistory'))}</h3><div id="listingPriceHistory"><p>${h(L('loading'))}</p></div><div id="vehiclePriceAlert"></div><section id="listingValue" class="market-listing-section"></section></section>`}`)}
 ${section('detailDescription',T('vehicleDescription'),`<p class="vehicle-description">${h(isSample(x)?D('description'):(x.description||X('noInfo')))}</p>${isSample(x)?`<div class="sample-note">${h(D('singleDemoNotice'))}</div><p class="photo-credit">${h(D('photoCredit'))} <a href="${h(GTR_PHOTO_PAGE)}" target="_blank" rel="noopener noreferrer">Wikimedia Commons · Joshua Spence · CC BY-SA 4.0</a></p>`:''}`)}
 ${section('detailSeller',L('detailSeller'),`<div class="detail-seller-summary"><img src="assets/limba/icons/profile.png" alt="" class="detail-seller-avatar"><div><strong>${h(seller)}</strong><p>${h([x.city,x.country?countryLabel(x.country):''].filter(Boolean).join(', '))}</p><small>${h(X('sellerClaims'))}</small></div></div><div id="detailDealerPanel" class="listing-dealer"></div>${!isDemo(x)&&state.user?.emailVerified?`<button class="outline-btn" type="button" id="sellerReviewsOpen">${icon('trust')}${h(L('sellerReviewTitle'))}</button><div id="sellerReviewsPanel"></div>`:''}${legacyEmail?`<a class="outline-btn" href="mailto:${h(encodeURIComponent(x.contactEmail))}?subject=${h(encodeURIComponent(x.title))}">${h(T('askSeller'))}</a>`:''}`)}
 <section class="detail-section"><h3>Limba Borderless</h3><div class="spec-table"><div><small>${h(L('customsInListingCountry'))}</small><strong>${h(customsLabel(x))}</strong></div></div>${detailKnownNumber(x.price,1)!==null?luxUI.borderless(x):''}</section>
 <div id="detailReportPanel"></div>${contactBar}`);

 detailModalOpening=false;
 luxUI.attachBorderless(x);
 if($('vehiclePassPlus'))$('vehiclePassPlus').onclick=()=>void openVehiclePassPlus(x);
 if($('sellerReviewsOpen'))$('sellerReviewsOpen').onclick=()=>void marketUI.showSellerReviews(x.id,$('sellerReviewsPanel'));
 $('modal').querySelector('.modal-panel').classList.add('market-detail');
 marketUI.loadPrices(x);
 void marketUI.attachVehiclePriceAlert(x);
 marketUI.attachLimbaValue(x);
 if(caps.dealer)dealerUI.attachListing(x,$('detailDealerPanel'));
 if(caps.report){
  const panel=document.createElement('div');panel.className='listing-report';
  const select=document.createElement('select');select.id='reportReason';select.setAttribute('aria-label',W('reportCar'));
  for(const reason of ['fraud','duplicate','inappropriate','other']){
   const option=document.createElement('option');option.value=reason;
   option.textContent=W({fraud:'reportFraud',duplicate:'reportDuplicate',inappropriate:'reportInappropriate',other:'reportOther'}[reason]);
   select.appendChild(option);
  }
  const button=document.createElement('button');button.className='outline-btn';button.type='button';
  button.textContent=W('reportCar');
  button.addEventListener('click',async()=>{
   if(!state.user||!state.fb){openAuth();return}
   if(!state.user.emailVerified){toast(W('verifiedRequired'));return}
   button.disabled=true;
   try{
    const m=state.fb.modules;
    if(await useSecureMarketplace()){
     await callSecureMarketplace('submitListingReport',{listingId:x.id,reason:select.value});
    }else{
     const reportId=`${state.user.uid}_${x.id}`;
     await m.setDoc(m.doc(state.fb.db,'reports',reportId),{listingId:x.id,reporterUid:state.user.uid,reason:select.value,createdAt:m.serverTimestamp()});
    }
    toast(W('reportSent'));
   }catch(e){console.error('report failed',e);toast(T('uploadFailed'))}
   finally{button.disabled=false}
  });
  panel.append(select,button);$('detailReportPanel').append(panel);
 }
 if(!fromHistory)history.pushState({lumaView:state.view,lumaSearchTab:mobileSearchSelected,lumaDetail:x.id},'',`#ad=${encodeURIComponent(x.id)}`);
 $('detailBack').addEventListener('click',()=>closeModal());
 if(focusSpecs)requestAnimationFrame(()=>$('detailSpecs')?.scrollIntoView({block:'start',behavior:'instant'}));
 document.querySelectorAll('[data-detail-section]').forEach(button=>button.addEventListener('click',()=>{const section=$(button.dataset.detailSection);section?.scrollIntoView({block:'start',behavior:'instant'});section?.querySelector('h3')?.focus({preventScroll:true});}));
 if(images.length<=1){$('photoPrev').disabled=true;$('photoNext').disabled=true;$('photoControls').classList.add('single-photo')}
 let picIndex=0;
 const updatePic=()=>{
  const image=images[picIndex];
  $('detailImage').src=image.src;
  if($('detailPhotoPosition'))$('detailPhotoPosition').textContent=L('photoNumber')+' '+(picIndex+1)+' / '+photos.length;
  $('detailPhotoCaption').textContent=marketUI.photoSummary(image.detail);
  $('detailPhotoCaption').classList.toggle('hidden',!image.detail);
  document.querySelectorAll('[data-photo-index]').forEach(button=>button.setAttribute('aria-current',String(Number(button.dataset.photoIndex)===picIndex)));
 };
 $('photoPrev').addEventListener('click',()=>{picIndex=(picIndex-1+images.length)%images.length;updatePic()});
 $('photoNext').addEventListener('click',()=>{picIndex=(picIndex+1)%images.length;updatePic()});
 for(const thumb of document.querySelectorAll('[data-photo-index]'))thumb.addEventListener('click',()=>{picIndex=Number(thumb.dataset.photoIndex);updatePic()});
 let gesture=null;
 const stage=$('detailImage');
 stage.addEventListener('pointerdown',e=>{if(e.isPrimary)gesture={id:e.pointerId,x:e.clientX,y:e.clientY};});
 stage.addEventListener('pointerup',e=>{if(gesture?.id!==e.pointerId)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;gesture=null;if(images.length>1&&Math.abs(dx)>=40&&Math.abs(dx)>Math.abs(dy)*1.3){picIndex=(picIndex+(dx<0?1:-1)+images.length)%images.length;updatePic();}});
 stage.addEventListener('pointercancel',()=>{gesture=null;});
 updatePic();
 syncDetailFavorite(x.id);
 $('detailLike')?.addEventListener('click',()=>{void toggleFavorite(x.id);syncDetailFavorite(x.id);});
 $('detailContact')?.addEventListener('click',event=>{if(caps.message)marketUI.startChat(x,event.currentTarget)});
 $('detailShare')?.addEventListener('click',async()=>{
  const url=isDemo(x)?`${location.origin}${location.pathname}#ad=${encodeURIComponent(x.id)}`:`https://limba-auto.web.app/inserat/${encodeURIComponent(x.id)}`;
  try{
   if(typeof navigator.share==='function'){await navigator.share({title:x.title,url});return}
   await navigator.clipboard.writeText(url);toast(T('linkCopied'));
  }catch(error){if(error.name!=='AbortError')toast(url)}
 });
}
const passTypes=['identification','ownership','service','maintenance','repair','invoice','inspection','accident','damage','warranty','battery','modification','equipment'];
const passLabels=['passIdentification','trustOwnership','passService','compareMaintenance','passRepair','passInvoice','passInspection','passAccident','photoDamage','compareWarranty','batteryReport','passModification','equipmentText'];
async function openVehiclePassPlus(car){
 const panel=$('vehiclePassPanel'),uid=state.user?.uid;if(!panel||!uid)return;
 const active=()=>panel.isConnected&&state.user?.uid===uid;
 const generation=(Number(panel.dataset.generation)||0)+1;panel.dataset.generation=String(generation);
 const current=()=>active()&&panel.dataset.generation===String(generation);
 const call=async(action,fields={})=>{if(!current())throw Error('closed');const result=await callSecureMarketplace('limbaVehiclePass',{action,listingId:car.id,...fields});if(!current())throw Error('closed');return result;};
 const message=document.createElement('p');message.setAttribute('role','status');message.textContent=L('loading');panel.replaceChildren(message);
 const button=(key,fn)=>{const b=document.createElement('button');b.type='button';b.className='outline-btn';b.textContent=L(key);b.onclick=async()=>{if(!current()||b.disabled)return;b.disabled=true;try{await fn();}catch{if(current())message.textContent=L('featureUnavailable');}finally{if(current())b.disabled=false;}};return b;};
 const input=(key,type='text')=>{const label=document.createElement('label');label.textContent=L(key);const field=document.createElement('input');field.type=type;label.append(field);return [label,field];};
 try{
  const result=await call('list',{acceptMultiPage:true});if(!Array.isArray(result.entries))throw Error('invalid');
  message.textContent=L('passPrivateNote');
  const ownId=document.createElement('p');ownId.textContent=L('adminAccountId')+': '+uid;panel.append(ownId);
  for(const item of result.entries){
   const pos=passTypes.indexOf(item.kind);if(pos<0)continue;
   const section=document.createElement('section'),line=document.createElement('p');line.textContent=[L(passLabels[pos]),item.date,item.mileage==null?'':item.mileage+' km',L(item.status==='document_filed'?'passFiled':'passSeller')].filter(Boolean).join(' · ');section.append(line);
   if(result.owner===true){const privateLine=document.createElement('p');privateLine.textContent=[item.notes,item.vin,item.public?L('passPublic'):L('passPrivate')].filter(Boolean).join(' · ');section.append(privateLine);}
   if(item.canRead===true)section.append(button('trustView',async()=>{
    const response=await call('read',{entryId:item.id,acceptMultiPage:true});
    const pages=Array.isArray(response.pages)?response.pages:[response.base64];
    if(response.mime!=='image/jpeg'||pages.length<1||pages.length>3||Array.isArray(response.pages)&&(response.pageCount!==pages.length||response.base64!=null)||pages.some(x=>typeof x!=='string'||!x.length||x.length>550000||!/^[A-Za-z0-9+/=]+$/.test(x))||pages.reduce((n,x)=>n+x.length,0)>1050000)throw Error('invalid');
    const images=pages.map((x,i)=>{const img=document.createElement('img');img.src='data:image/jpeg;base64,'+x;img.alt=L(passLabels[pos])+' '+(i+1)+'/'+pages.length;img.style.maxWidth='100%';return img;});
    await Promise.all(images.map(img=>img.decode()));if(!current())return;
    section.querySelectorAll('img').forEach(img=>img.remove());section.append(...images);
   }));
   if(result.owner===true){
    const reviewLabels={not_requested:'trustNotChecked',pending:'trustPending',in_review:'trustReview',reviewed:'documentReviewed',rejected:'trustRejected',expired:'trustExpired',withdrawn:'trustRevoked',revoked:'trustRevoked'};
    if(Object.hasOwn(reviewLabels,item.documentReview)){
      const note=document.createElement('p');note.textContent=L('documentReviewTitle')+': '+L(reviewLabels[item.documentReview])+' · '+L('documentReviewNote');section.append(note);
      const pending=['pending','in_review','reviewed'].includes(item.documentReview);
      if(pending||item.canRead===true)section.append(button(pending?'trustWithdraw':'trustSubmit',async()=>{
       if(!window.confirm(L(pending?'trustWithdraw':'documentReviewConsent')))return;
       if(!current())return;
       await callSecureMarketplace('limbaVehicleDocumentReview',{action:pending?'withdraw':'request',entryId:item.id,...(pending?{}:{consent:true})});
       if(current())await openVehiclePassPlus(car);
      }));
    }
    if(item.canRead===true){const [label,recipient]=input('passRecipient');recipient.maxLength=128;recipient.value=item.recipientUid||'';section.append(label,button('passShare',async()=>{if(!window.confirm(L('passShareConsent')))return;await call('share',{entryId:item.id,recipientUid:recipient.value.trim(),consent:true});await openVehiclePassPlus(car);}),button('passUnshare',async()=>{await call('unshare',{entryId:item.id});await openVehiclePassPlus(car);}));}
    section.append(button('passRemove',async()=>{if(!window.confirm(L('passRemove')))return;await call('remove',{entryId:item.id});await openVehiclePassPlus(car);}));
   }
   panel.append(section);
  }
  if(result.owner!==true)return;
  const form=document.createElement('div');form.className='form-stack';
  const kindLabel=document.createElement('label');kindLabel.textContent='Limba Vehicle Pass+';const kind=document.createElement('select');passTypes.forEach((value,i)=>{const option=document.createElement('option');option.value=value;option.textContent=L(passLabels[i]);kind.append(option);});kindLabel.append(kind);
  const [dateLabel,date]=input('passDate','date'),[kmLabel,km]=input('passMileage','number'),[noteLabel,notes]=input('passNotes'),[vinLabel,vin]=input('passVin'),[fileLabel,file]=input('passEvidence','file'),[publicLabel,pub]=input('passPublic','checkbox');
  date.value=new Date().toISOString().slice(0,10);km.min='0';km.max='1500000';km.step='1';notes.maxLength=500;vin.maxLength=17;file.accept='image/jpeg';kind.onchange=()=>{vinLabel.hidden=kind.value!=='identification';if(vinLabel.hidden)vin.value='';};
  form.append(kindLabel,dateLabel,kmLabel,noteLabel,vinLabel,fileLabel,publicLabel,button('passAdd',async()=>{
    const fields={kind:kind.value,date:date.value,mileage:km.value===''?null:Number(km.value),notes:notes.value,vin:vin.value.trim().toUpperCase(),public:pub.checked};
    const selected=file.files?.[0];if(selected){if(selected.type!=='image/jpeg'||selected.size<1||selected.size>2*1024*1024||!window.confirm(L('passEvidenceConsent')))return;
      const url=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(selected);});if(!current()||!url.startsWith('data:image/jpeg;base64,'))throw Error('invalid');fields.base64=url.split(',')[1];fields.consent=true;}
    await call('add',fields);await openVehiclePassPlus(car);
  }));panel.append(form);
 }catch{if(current())message.textContent=L('featureUnavailable');}
}
async function fetchListing(id,{fresh=false}={}){
 if(!id||typeof id!=='string'||id.includes('/')||id.length>1500)return null;
 if(!fresh){const local=state.listings.find(car=>car.id===id);if(local&&(local.uid||isDemo(local)))return local}
 if(!state.fb&&!(await connectFirebase()))return null;
 const {db,modules:m}=state.fb;
 const ref=m.doc(db,'listings',id),snapshot=await (fresh||marketplaceSearch.enabled?m.getDocFromServer(ref):m.getDoc(ref));
 const data=snapshot.data();
 return data?.category==='vehicles'?{...data,id,createdAt:data.createdAt?.toMillis?.()||0}:null;
}
async function openListing(id,{guard=()=>true,fromHistory=false,focusSpecs=false,fresh=false}={}){
 try{
  const listing=await fetchListing(id,{fresh:fresh||!offlinePreview});
  if(!guard())return;
  if(!listing||((state.view==='dashboard'||(state.view==='swipe'&&driveEnabled&&!offlinePreview))&&(listing.status!=='active'||isDemo(listing))))throw Error('Listing unavailable');
  recordDrive(listing,state.view==='swipe'?'interest':'view');
  if(dashboardPersonal()&&!isDemo(listing)&&listing.status==='active'){dashboardRecent=[id,...dashboardRecent.filter(v=>v!==id)].slice(0,20);renderDashboard();}
  showDetails(id,{fromHistory,listing,focusSpecs});
 }catch{if(guard())toast(L('listingUnavailable'))}
}
async function hydrateFavorites(generation,{refresh=false}={}){
 const ids=state.favorites.filter(id=>!favoriteCars.has(id)||refresh);
 for(let offset=0;offset<ids.length&&generation===accountLoad;offset+=8){
  const cars=await Promise.allSettled(ids.slice(offset,offset+8).map(id=>fetchListing(id,{fresh:!offlinePreview})));
  if(generation!==accountLoad)return;
  for(const [index,result] of cars.entries()){const id=ids[offset+index];if(result.status==='fulfilled'&&result.value?.status==='active'&&state.favorites.includes(id))favoriteCars.set(id,result.value);else favoriteCars.delete(id);}
 }
 if(generation===accountLoad)mergeListings();
}
async function toggleFavorite(id){
 const add=!state.favorites.includes(id);
 state.favorites=add?[...state.favorites,id]:state.favorites.filter(x=>x!==id);
 if(add){
  const car=state.listings.find(item=>item.id===id);
  if(offlinePreview&&(car?.uid||isDemo(car)))favoriteCars.set(id,car);
  else void hydrateFavorites(accountLoad);
 }
 else{favoriteCars.delete(id);luxUI.clearSelection(id)}
 persistAccount('favorites',state.favorites);renderAll();
 if(state.user&&!state.user.isPreview&&state.fb){
  const {db,modules:m}=state.fb;
  try{const ref=m.doc(db,'users',state.user.uid,'favorites',id);if(add)await m.setDoc(ref,{createdAt:m.serverTimestamp()});else await m.deleteDoc(ref)}
  catch(error){console.warn('favorite sync',error)}
 }
}
const searchIdentity=item=>savedSearchKey(item,Object.keys(state.filters));
async function saveSearch(){
 if(!showFilterValidation())return;
 const filters=smartFilterState();
 const name=([filters.make,filters.model,filters.keyword].filter(Boolean).join(' ')||T('yourSavedSearch')).slice(0,120);
 const item={name,filters,countries:[...state.countries],...(state.radius?{radius:state.radius}:{})};
 const result=await mutateSearches(items=>[item,...items.filter(other=>searchIdentity(other)!==searchIdentity(item))].slice(0,20));
 if(!result)return;
 // Alerts are independent opt-ins; removing a saved search never silently disables them.
 toast(result.synced?T('searchSaved'):L('filterLocalOnly'));
}
async function dropSearch(index){
 const item=state.searches[index];
 if(!item)return;
 const identity=searchIdentity(item);
 const result=await mutateSearches(items=>items.filter(other=>searchIdentity(other)!==identity));
 if(!result)renderSavedSearches();
}
async function mutateSearches(change){
 const before=state.searches;
 const user=state.user, fb=state.fb;
 let next=change(before), synced=false;
 if(user&&!user.isPreview&&fb){
  const {db,modules:m}=fb;
  const ref=m.doc(db,'users',user.uid,'data','searches');
  try{
   next=await m.runTransaction(db,async tx=>{
    const snap=await tx.get(ref);
    const updated=change(snap.exists()&&Array.isArray(snap.data().items)?normalizeSavedSearches(snap.data().items):before);
    tx.set(ref,{items:updated.map(item=>({...item,filters:compactSearchFilters(item.filters||{})}))});
    return updated;
   });
   synced=true;
  }catch(error){
   // Never silently discard technical filters to satisfy older deployed rules.
   console.warn('saved search sync failed',error);
   if(user?.uid===state.user?.uid)toast(L('featureUnavailable'));
   return null;
  }
 }
 if(user?.uid!==state.user?.uid)return null;
 state.searches=next;persistAccount('searches',next);renderSavedSearches();
 const nextKeys=new Set(next.map(searchIdentity));
 return {removed:before.filter(item=>!nextKeys.has(searchIdentity(item))),synced};
}
let countryWriteQueue=Promise.resolve();
function saveCountries({notify=true}={}){
 const countries=[...new Set(state.countries)].filter(code=>COUNTRIES.some(item=>item[0]===code));
 persistAccount('countries',countries);searchChanged();
 const user=state.user,fb=state.fb;
 if(!user||user.isPreview||!fb){
  $('prefsStatus').textContent='Suchländer nur auf diesem Gerät gespeichert. Für Synchronisation anmelden.';
  if(notify)toast($('prefsStatus').textContent);
  return Promise.resolve(false);
 }
 countryWriteQueue=countryWriteQueue.catch(()=>{}).then(async()=>{
  try{
   const m=fb.modules;await m.setDoc(m.doc(fb.db,'users',user.uid,'data','preferences'),{countries});
   if(state.user?.uid===user.uid){
    $('prefsStatus').textContent='Suchländer im Benutzerkonto gespeichert und geräteübergreifend verfügbar.';
    if(notify)toast(T('settingsSaved'));
   }
   return true;
  }catch(error){
   console.warn('country preference sync',error);
   if(state.user?.uid===user.uid){
    $('prefsStatus').textContent='Synchronisation fehlgeschlagen. Die Auswahl bleibt lokal gespeichert.';
    if(notify)toast($('prefsStatus').textContent);
   }
   return false;
  }
 });
 return countryWriteQueue;
}
function resetFilters(){state.filters={...blankFilters};state.countries=[];state.sort='latest';state.radius=null;state.radiusName='';renderInputs();renderRadius();void saveCountries({notify:false});}
function bindPlaces({input,results,status,country=()=>undefined,choose,changed,enabled=()=>marketplaceSearch.enabled}){
 let revision=0,timer;
 const close=()=>{results.replaceChildren();results.classList.add('hidden')};
 input.addEventListener('input',()=>{
  const query=input.value.trim(),current=++revision;
  clearTimeout(timer);close();changed();
  status.textContent='';
  if(query.length<2||!enabled())return;
  timer=setTimeout(async()=>{
   status.textContent=L('loading');
   try{
    const countryCode=country();
    const {places}=await callSecureMarketplace('lookupListingPlaces',{query,...(countryCode?{country:countryCode}:{})});
    if(current!==revision||!input.isConnected)return;
    status.textContent=places.length?'':L('placesEmpty');
    const buttons=places.map(place=>{
     const button=document.createElement('button');button.type='button';
     button.textContent=[place.name,place.region,countryLabel(place.country)].filter(Boolean).join(', ');
     button.addEventListener('click',()=>{input.value=place.name;choose(place);close();input.focus()});
     return button;
    });
    results.replaceChildren(...buttons);results.classList.toggle('hidden',!buttons.length);
   }catch{if(current===revision&&input.isConnected)status.textContent=L('placesUnavailable')}
  },280);
 });
 input.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!results.classList.contains('hidden')){event.stopPropagation();close();status.textContent=''}
  if(event.key==='ArrowDown'&&!results.classList.contains('hidden')){event.preventDefault();results.querySelector('button')?.focus()}
 });
 return ()=>{revision++;clearTimeout(timer);close();status.textContent=''};
}
let clearRadiusResults;
function renderRadius(){
 clearRadiusResults?.();
 $('radiusPlace').value=state.radiusName;
 if(state.radius&&[...$('radiusDistance').options].some(option=>Number(option.value)===state.radius.km))$('radiusDistance').value=String(state.radius.km);
 else $('radiusDistance').value='50';
 if(state.radius&&!state.radiusName)$('radiusStatus').textContent=L('radiusRestored');
}
function wireRadius(){
 clearRadiusResults=bindPlaces({input:$('radiusPlace'),results:$('radiusPlaces'),status:$('radiusStatus'),
  country:()=>state.countries.length===1?state.countries[0]:undefined,
  choose:place=>{
   state.radius={placeId:place.id,km:Number($('radiusDistance').value)};
   state.radiusName=place.name;
   searchChanged();
  },
  changed:()=>{if(state.radius){state.radius=null;state.radiusName='';searchChanged()}}});
 $('radiusDistance').addEventListener('change',()=>{
  if(!state.radius){$('radiusStatus').textContent=L('choosePlace');return}
  state.radius={...state.radius,km:Number($('radiusDistance').value)};
  searchChanged();
 });
}
function updateThemeColor(){
 const preference=document.documentElement.dataset.theme;
 const dark=preference==='dark'||(!preference&&matchMedia('(prefers-color-scheme: dark)').matches);
 document.querySelector('meta[name=theme-color]').content=dark?'#08151f':'#f5f6fb';
}
function setTheme(value){
 if(value==='system')delete document.documentElement.dataset.theme;
 else document.documentElement.dataset.theme=value;
 $('settingsTheme').value=value;
 persist('theme',value);
 updateThemeColor();
}
async function hashPreviewPassword(password,salt){const encoded=new TextEncoder();const key=await crypto.subtle.importKey('raw',encoded.encode(password),'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoded.encode(salt),iterations:120000,hash:'SHA-256'},key,256);return Array.from(new Uint8Array(bits)).map(v=>v.toString(16).padStart(2,'0')).join('')}
function loginPreview(username){const label=username.trim().toLowerCase();switchAccount({uid:'preview-'+label,email:label,isPreview:true,emailVerified:true});persist('previewSession',{username:label});closeModal();applyTranslations();toast(F('welcomePreview'))}
function openAuth(){
 if(state.user){const preview=Boolean(state.user.isPreview);modal(`<h2 id="modalTitle">${icon('user')} ${h(state.user.email||'')}</h2>${preview?`<div class="sample-note">${h(F('previewMode'))} · ${h(F('previewNotSynced'))}</div>`:`<p>${h(T(state.user.emailVerified?'verifiedBadge':'notVerified'))}</p>`}<div class="detail-actions"><button id="logout" class="outline-btn">${h(F('signOut'))}</button>${!preview&&!state.user.emailVerified?`<button id="verification" class="primary-btn">${icon('security')}${h(T('sendVerification'))}</button><button id="verificationRefresh" class="outline-btn">${icon('check')}${h(D('refreshVerification'))}</button>`:''}</div>${preview?'':`<section id="dealerAccountPanel"></section><button type="button" id="privacyOpen" class="outline-btn">${icon('security')}</button>`}`);
  if(!preview){dealerUI.renderAccount();void dealerUI.refreshReviewer();privacyUI.attach()}
  $('logout').addEventListener('click',async()=>{if(preview){switchAccount(null);persist('previewSession',null);closeModal();applyTranslations()}else if(state.fb){await state.fb.modules.signOut(state.fb.auth);closeModal()}});
  if(!preview&&!state.user.emailVerified){$('verification').addEventListener('click',async()=>{try{await state.fb.modules.sendEmailVerification(state.user);toast(T('checkEmail'))}catch{toast(T('authFailure'))}});$('verificationRefresh').addEventListener('click',async()=>{try{await state.user.reload();await state.user.getIdToken(true);await dealerUI.submitVerified(state.user);applyTranslations();void refreshProfileRoles();if(pendingContact&&state.user.emailVerified)void resumeContact();else openAuth()}catch{toast(T('authFailure'))}})}return;
 }
 if(offlinePreview){openPreviewAuth();return}
 modal(`<h2 id="modalTitle">${icon('lock')} ${h(F('accountLogin'))}</h2>
  <form id="authForm" class="form-stack">
   <label>${h(T('email'))}<input id="authEmail" type="email" required autocomplete="username" maxlength="254"></label>
   <label>${h(T('password'))}<input id="authPassword" type="password" required autocomplete="current-password"></label>
   <label id="confirmWrap" class="hidden">${h(F('confirmPassword'))}<input id="authConfirm" type="password" autocomplete="new-password"></label>
   <label><input id="registerCheck" type="checkbox"> ${h(T('register'))}</label>
   <fieldset id="accountTypeFields" class="form-stack hidden" disabled>
    <label>${h(L('accountType'))}<select id="registrationType"><option value="privateSeller">${h(T('privateSeller'))}</option><option value="dealer">${h(T('dealer'))}</option></select></label>
    <label id="registrationCompanyField" class="hidden">${h(L('dealerCompany'))}
      <input id="registrationCompany" minlength="2" maxlength="120" autocomplete="organization"></label>
   </fieldset>
   <button id="authSubmit" class="primary-btn" type="submit">${h(T('login'))}</button>
   <button type="button" id="passwordReset" class="outline-btn">${icon('lock')}${h(T('forgotPassword'))}</button>
   <p id="authNote" class="helper" role="status" aria-live="polite"></p>
  </form>`);
 const email=$('authEmail'), password=$('authPassword'), confirm=$('authConfirm');
 const register=$('registerCheck'), submit=$('authSubmit'), reset=$('passwordReset'), note=$('authNote');
 const typeFields=$('accountTypeFields'), type=$('registrationType'), company=$('registrationCompany');
 function syncAccountType(){
  const dealer=register.checked&&type.value==='dealer';
  typeFields.classList.toggle('hidden',!register.checked);
  typeFields.disabled=!register.checked;
  $('registrationCompanyField').classList.toggle('hidden',!dealer);
  company.required=dealer;
  company.disabled=!dealer;
 }
 type.addEventListener('change',syncAccountType);
 register.addEventListener('change',()=>{
  syncAccountType();
  $('confirmWrap').classList.toggle('hidden',!register.checked);
  confirm.required=register.checked;
  password.autocomplete=register.checked?'new-password':'current-password';
  submit.textContent=T(register.checked?'register':'login');
 });
 async function withAuth(action){
  submit.disabled=reset.disabled=register.disabled=true;
  note.textContent='';
  try{
   if(!(await connectFirebase())){note.textContent=T('authUnavailable');return}
   await action(state.fb);
  }catch(error){
   const invalid=['auth/invalid-credential','auth/wrong-password','auth/user-not-found','auth/invalid-email'];
   note.textContent=invalid.includes(error.code)?F('loginInvalid'):
    error.code==='auth/email-already-in-use'?F('accountExists'):T('authFailure');
  }finally{submit.disabled=reset.disabled=register.disabled=false}
 }
 $('authForm').addEventListener('submit',event=>{
  event.preventDefault();
  const address=email.value.trim();
  const value=password.value;
  if(register.checked&&value.length<8){note.textContent=F('minPassword');return}
  if(register.checked&&confirm.value!==value){note.textContent=F('passwordsMismatch');return}
  const dealerName=register.checked&&type.value==='dealer'?company.value.trim():null;
  if(dealerName!==null&&dealerName.length<2){note.textContent=L('dealerCompany');return}
  void withAuth(async ({auth,modules})=>{
   if(register.checked){
    const credential=await modules.createUserWithEmailAndPassword(auth,address,value);
    const application=dealerName?dealerUI.saveApplication(credential.user,dealerName).then(()=>true,()=>false):Promise.resolve(true);
    await modules.sendEmailVerification(credential.user);
    toast(await application?T('checkEmail'):L('dealerSaveError'));
   }else await modules.signInWithEmailAndPassword(auth,address,value);
   if(submit.isConnected&&!pendingContact)closeModal();
  });
 });
 reset.addEventListener('click',()=>{
  if(!email.reportValidity())return;
  const address=email.value.trim();
  void withAuth(async ({auth,modules})=>{
   await modules.sendPasswordResetEmail(auth,address);
   toast(T('checkEmail'));
  });
 });
}
function openPreviewAuth(){
 modal(`<h2 id="modalTitle">${icon('lock')} ${h(F('accountLogin'))}</h2>
  <form id="authForm" class="form-stack">
   <label>${h(F('usernameOrEmail'))}<input id="authEmail" required autocomplete="username" maxlength="32"></label>
   <label>${h(T('password'))}<input id="authPassword" type="password" required autocomplete="current-password"></label>
   <label id="confirmWrap" class="hidden">${h(F('confirmPassword'))}<input id="authConfirm" type="password" autocomplete="new-password"></label>
   <label><input id="registerCheck" type="checkbox"> ${h(F('localRegister'))}</label>
   <button id="authSubmit" class="primary-btn" type="submit">${h(T('login'))}</button>
   <p id="authNote" class="helper" role="status"></p>
  </form>`);
 const register=$('registerCheck');
 register.addEventListener('change',()=>{
  $('confirmWrap').classList.toggle('hidden',!register.checked);
  $('authSubmit').textContent=register.checked?F('localRegister'):T('login');
 });
 $('authForm').addEventListener('submit',async event=>{
  event.preventDefault();
  const username=$('authEmail').value.trim().toLowerCase();
  const password=$('authPassword').value;
  const note=$('authNote');
  note.textContent='';
  if(!/^[a-z0-9._-]{3,32}$/.test(username)||username==='limba'){note.textContent=F('requiredFields');return}
  const accounts=restore('previewAccounts',{});
  try{
   if(register.checked){
    if(password.length<6){note.textContent=F('minPassword');return}
    if(password!==$('authConfirm').value){note.textContent=F('passwordsMismatch');return}
    if(Object.hasOwn(accounts,username)){note.textContent=F('accountExists');return}
    const salt=Array.from(crypto.getRandomValues(new Uint8Array(16))).map(x=>x.toString(16).padStart(2,'0')).join('');
    Object.defineProperty(accounts,username,{value:{salt,hash:await hashPreviewPassword(password,salt)},enumerable:true,configurable:true,writable:true});
    persist('previewAccounts',accounts);
   }else if(!Object.hasOwn(accounts,username)||await hashPreviewPassword(password,accounts[username].salt)!==accounts[username].hash){
    note.textContent=F('loginInvalid');return;
   }
   loginPreview(username);
  }catch{note.textContent=F('loginInvalid')}
 });
}

let sellCatalogChooser=null;
// Re-encode live uploads instead of forwarding source EXIF/GPS metadata.
// Margins are percentages of the EXIF-oriented image. Keep at least 5% on each axis.
function freePhotoCropBounds(width,height,margins){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||!Array.isArray(margins)||margins.length!==4||margins.some(n=>!Number.isInteger(n)||n<0||n>95)||margins[0]+margins[2]>95||margins[1]+margins[3]>95)throw Error('Invalid crop');
 const [left,top,right,bottom]=margins;
 const x=Math.floor(width*left/100),y=Math.floor(height*top/100);
 return {x,y,width:Math.max(1,width-Math.floor(width*right/100)-x),height:Math.max(1,height-Math.floor(height*bottom/100)-y)};
}
async function sanitizedListingPhoto(file,operation='none',margins=null){
 if(!file||file.size<1||file.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Invalid source photo');
 const bitmap=await createImageBitmap(file);
 try{
  if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>40000000)throw Error('Invalid image dimensions');
  let sx=0,sy=0,sw=bitmap.width,sh=bitmap.height;
  if(operation==='crop'){if(sw/sh>4/3){sw=Math.max(1,Math.floor(sh*4/3));sx=Math.floor((bitmap.width-sw)/2);}else{sh=Math.max(1,Math.floor(sw*3/4));sy=Math.floor((bitmap.height-sh)/2);}}
  if(operation==='freeCrop'){const crop=freePhotoCropBounds(bitmap.width,bitmap.height,margins);sx=crop.x;sy=crop.y;sw=crop.width;sh=crop.height;}
  const scale=Math.min(1,1600/Math.max(sw,sh));
  const width=Math.max(1,Math.round(sw*scale)),height=Math.max(1,Math.round(sh*scale));
  const canvas=document.createElement('canvas');
  canvas.width=operation==='rotate'?height:width;canvas.height=operation==='rotate'?width:height;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Photo processing unavailable');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  if(operation==='rotate'){ctx.translate(canvas.width,0);ctx.rotate(Math.PI/2);}
  ctx.drawImage(bitmap,sx,sy,sw,sh,0,0,width,height);
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(Error('Photo encoding failed')),'image/jpeg',0.82));
  if(blob.type!=='image/jpeg'||blob.size<1||blob.size>=5*1024*1024)throw Error('Invalid processed photo');
  return blob;
 }finally{bitmap.close();}
}
async function openPhotoReplacement(id){
 const uid=state.user?.uid;
 try {
  const listing=await fetchListing(id,{fresh:true});
  if(!photoReplacementEnabled||!uid||state.user?.uid!==uid||state.view!=='mine'||listing?.uid!==uid||!listing.images?.length)return;
  const expected=[...listing.images];
  modal(`<h2 id="modalTitle" data-glyph="camera">${h(L('photoDetails'))}</h2><form id="replacePhotoForm" class="form-stack"><label>${h(L('photoDetails'))}<select name="operation"><option value="replace">${h(L('replacePhoto'))}</option>${expected.length<6?`<option value="add">${h(L('addListingPhoto'))}</option>`:''}${expected.length>1?`<option value="remove">${h(L('removeCompanyPhoto'))}</option>`:''}${typeof photoTransformEnabled!=='undefined'&&photoTransformEnabled?`<option value="rotate">${h(L('photoRotate'))}</option><option value="crop">${h(L('photoCrop'))} (4:3)</option><option value="freeCrop">${h(L('photoCrop'))}</option>`:''}</select></label><label>${h(L('photoNumber'))}<select name="slot">${expected.map((_,i)=>`<option value="${i}">${i+1}</option>`).join('')}</select></label><img id="replacePhotoThumb" class="photo-order-thumb" width="160" height="120" alt="${h(L('photoNumber'))}" src="${h(safeURL(expected[0]))}"><label>${h(L('replacePhoto'))}<input name="file" type="file" required accept="image/jpeg,image/png,image/webp"></label><div id="remoteCropEditor" class="form-stack" hidden></div><p>${h(L('replacePhotoNote'))}</p><button class="primary-btn" type="submit">${icon('check')}${h(L('saveChanges'))}</button><p role="status"></p></form>`);
  const form=$('replacePhotoForm'),note=form.querySelector('[role=status]'),button=form.querySelector('button'),slotInput=form.querySelector('[name=slot]'),fileInput=form.querySelector('[name=file]'),opInput=form.querySelector('[name=operation]'),thumb=$('replacePhotoThumb');
  const current=()=>state.user?.uid===uid&&form.isConnected;
  const cropEditor=$('remoteCropEditor');let margins=[0,0,0,0],cropEpoch=0,cropReady=false;
  async function prepareRemoteCrop(slot,epoch){
   if(!cropEditor)return;
   const fb=state.fb,source=expected[slot];
   const valid=()=>current()&&epoch===cropEpoch&&opInput.value==='freeCrop'&&state.fb===fb&&fb?.auth?.currentUser?.uid===uid;
   try{
    const path=rulePhotoPath(String(source).split('&token=')[0],fb?.storage?.app?.options?.storageBucket);
    if(!path||!path.startsWith('listings/'+uid+'/'+id+'/')||!fb?.modules?.getBytes||!valid())throw Error('Photo unavailable');
    const bytes=await fb.modules.getBytes(fb.modules.ref(fb.storage,path),5*1024*1024);
    if(!valid())return;
    const ext=path.split('.').pop(),img=new Image(),url=URL.createObjectURL(new Blob([bytes],{type:ext==='jpg'?'image/jpeg':'image/'+ext}));
    img.onload=()=>{URL.revokeObjectURL(url);if(!valid())return;if(img.naturalWidth*img.naturalHeight>24000000||!img.naturalWidth){note.textContent=L('photoProcessingFailed');return;}
     const canvas=document.createElement('canvas');canvas.width=320;canvas.height=200;canvas.style.maxWidth='100%';canvas.setAttribute('aria-label',L('photoCrop'));cropEditor.append(canvas);
     const draw=()=>{const c=freePhotoCropBounds(img.naturalWidth,img.naturalHeight,margins),ctx=canvas.getContext('2d');if(!ctx)return;ctx.clearRect(0,0,320,200);const scale=Math.min(320/c.width,200/c.height);const w=c.width*scale,h=c.height*scale;ctx.drawImage(img,c.x,c.y,c.width,c.height,(320-w)/2,(200-h)/2,w,h);};
     ['photoCropLeft','photoCropTop','photoCropRight','photoCropBottom'].forEach((key,i)=>{const label=document.createElement('label'),value=document.createElement('span'),input=document.createElement('input');value.textContent=L(key)+' 0%';input.type='range';input.min='0';input.max='95';input.value='0';input.setAttribute('aria-label',L(key));input.oninput=()=>{if(!valid())return;margins[i]=Math.min(Number(input.value),95-margins[(i+2)%4]);input.value=String(margins[i]);value.textContent=L(key)+' '+margins[i]+'%';draw();};label.append(value,input);cropEditor.append(label);});
     draw();cropReady=true;button.disabled=false;note.textContent='';
    };
    img.onerror=()=>{URL.revokeObjectURL(url);if(valid())note.textContent=L('photoProcessingFailed');};img.src=url;
   }catch{if(valid())note.textContent=L('photoProcessingFailed');}
  }
  function sync(){const op=opInput.value;slotInput.disabled=op==='add';fileInput.disabled=!['replace','add'].includes(op);fileInput.required=!fileInput.disabled;thumb.hidden=op==='add';if(op!=='add')thumb.src=safeURL(expected[Number(slotInput.value)]);
   const epoch=++cropEpoch;margins=[0,0,0,0];cropReady=false;
   if(cropEditor){cropEditor.replaceChildren();cropEditor.hidden=op!=='freeCrop';}
   button.disabled=op==='freeCrop';if(op==='freeCrop'){note.textContent=L('loading');void prepareRemoteCrop(Number(slotInput.value),epoch);}
  }
  slotInput.addEventListener('change',sync);opInput.addEventListener('change',sync);
  form.addEventListener('submit',async event=>{event.preventDefault();if(!current()||button.disabled)return;const operation=opInput.value,slot=operation==='add'?expected.length:Number(slotInput.value),file=fileInput.files[0];if(operation==='remove'&&!window.confirm(L('confirmPhotoRemoval')))return;if(operation==='freeCrop'&&!cropReady)return;if(['rotate','crop'].includes(operation)&&!window.confirm(L(operation==='rotate'?'photoRotate':'photoCrop')+'?'))return;if(['replace','add'].includes(operation)&&(!file||file.size>=5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))){note.textContent=T('fileError');return;}button.disabled=true;slotInput.disabled=true;opInput.disabled=true;fileInput.disabled=true;note.textContent=L('loading');try{let payload={listingId:id,expected,slot,operation,...(operation==='freeCrop'?{margins:[...margins]}:{})};if(['replace','add'].includes(operation)){const clean=await sanitizedListingPhoto(file);const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(clean);});payload={...payload,mimeType:clean.type,base64};}if(!current())return;await callSecureMarketplace('replaceListingPhoto',payload);if(current()){closeModal({replaceHistory:true});marketplaceSearch.refresh({force:true});toast(L('saveChanges'));}}catch{if(current())note.textContent=L('replacePhotoFailed');}finally{if(current()){button.disabled=false;opInput.disabled=false;sync();}}});
 }catch{toast(L('listingUnavailable'));}
}
async function openPhotoOrder(id){
 const uid=state.user?.uid;
 try{
  const listing=await fetchListing(id,{fresh:true});
  if(!uid||state.view!=='mine'||state.user?.uid!==uid||listing?.uid!==uid||!Array.isArray(listing.images)||listing.images.length<2)return;
  const expected=[...listing.images],order=expected.map((_,i)=>i);
  const de=state.locale==='de';
  modal(`<h2 id="modalTitle" data-glyph="camera">${de?'Fotos sortieren':'Reorder photos'}</h2><p>${de?'Das erste Foto ist das Titelbild.':'The first photo is the cover.'}</p><div id="photoOrderRows"></div><p id="photoOrderNote" role="status"></p><button class="primary-btn" id="photoOrderSave">${icon('check')}${de?'Speichern':'Save'}</button>`);
  const rows=$('photoOrderRows'),save=$('photoOrderSave'),note=$('photoOrderNote');
  function draw(){rows.innerHTML=order.map((index,slot)=>`<div class="market-listing-section"><img width="100" height="75" class="photo-order-thumb" src="${h(safeURL(expected[index]))}" alt="${h(de?'Foto':'Photo')} ${index+1}"><span> ${slot===0?(de?'Titelbild':'Cover'):slot+1} </span><button type="button" class="outline-btn" data-move="${slot}" data-step="-1" aria-label="${de?'Nach oben':'Move up'}" ${slot===0?'disabled':''}>↑</button><button type="button" class="outline-btn" data-move="${slot}" data-step="1" aria-label="${de?'Nach unten':'Move down'}" ${slot===order.length-1?'disabled':''}>↓</button></div>`).join('');}
  rows.addEventListener('click',event=>{const b=event.target.closest('[data-move]');if(!b||save.disabled)return;const i=Number(b.dataset.move),j=i+Number(b.dataset.step);if(j<0||j>=order.length)return;[order[i],order[j]]=[order[j],order[i]];draw()});
  save.addEventListener('click',async()=>{if(state.user?.uid!==uid)return;save.disabled=true;try{await callSecureMarketplace('reorderListingPhotos',{listingId:id,expected,order});if(save.isConnected&&state.user?.uid===uid){closeModal({replaceHistory:true});toast(de?'Fotos gespeichert':'Photos saved');marketplaceSearch.refresh({force:true});}}catch{if(note.isConnected){note.textContent=de?'Nicht gespeichert. Bitte Inserat neu laden und erneut versuchen.':'Not saved. Reload the listing and try again.';save.disabled=false;}}});draw();
 }catch{toast(L('listingUnavailable'))}
}
function openSell(id=null){if(typeof id!=='string')id=null;const existing=id?state.listings.find(x=>x.id===id&&x.uid===state.user?.uid):null;const editing=!!existing;if(id&&!editing)return;
 const dealerApproved=dealerUI.approved();
 if(!state.user){openAuth();return}if(!state.user.isPreview&&!state.firebaseReady){openAuth();return}if(!state.user.emailVerified){toast(T('verifiedRequired'));openAuth();return}
 const mk=CAR_MAKES.map(v=>`<option value="${h(v)}"></option>`).join('');const y=Array.from({length:new Date().getFullYear()-1949},(_,i)=>new Date().getFullYear()+1-i).map(v=>`<option value="${v}">${v}</option>`).join('');const cs=COUNTRIES.map(([c,fl])=>`<option value="${c}">${fl} ${h(countryLabel(c))}</option>`).join('');const chooser=(name,values)=>`<label>${h(T(name))}<select name="${name}" required>${values.map(v=>`<option value="${v}">${h(T(v))}</option>`).join('')}</select></label>`;
 modal(`<h2 id="modalTitle">${icon('add_car')} ${h(F('vehicleProfile'))}</h2><p class="sample-note">${h(state.user.isPreview?F('previewMode'):T('uploadPhotoNote'))}</p><form id="sellForm" class="form-grid"><div class="sell-catalog-label"><label for="sellMake">${h(T('make'))}</label><div class="catalog-select"><input id="sellMake" name="make" maxlength="35" required autocomplete="off" placeholder="${h(T('makeExample'))}" role="combobox" aria-controls="sellMakeDropdown" aria-expanded="false" aria-autocomplete="list"><button type="button" class="catalog-trigger" data-catalog-toggle="sellMake" aria-label="${h(S('showMakes'))}">▾</button><div id="sellMakeDropdown" class="catalog-options hidden" role="listbox"></div></div><datalist id="sellMakeOptions">${mk}</datalist></div><div class="sell-catalog-label"><label for="sellModel">${h(T('model'))}</label><div class="catalog-select"><input id="sellModel" name="model" maxlength="65" required autocomplete="off" role="combobox" aria-controls="sellModelDropdown" aria-expanded="false" aria-autocomplete="list"><button type="button" class="catalog-trigger" data-catalog-toggle="sellModel" aria-label="${h(S('showModels'))}">▾</button><div id="sellModelDropdown" class="catalog-options hidden" role="listbox"></div></div><datalist id="sellModelOptions"></datalist></div><label>${h(F('modelExtension'))}<input name="modelExtension" maxlength="40" autocomplete="off" placeholder="${h(F('modelExtensionHint'))}"></label><label>${h(T('firstReg'))}<select name="year" required>${y}</select></label><label>${h(T('mileage'))}<input name="mileage" type="number" min="0" max="1500000" required></label>${chooser('fuel',['petrol','diesel','hybrid','electric'])}${chooser('transmission',['manual','automatic'])}${chooser('body',['suv','sedan','wagon','hatchback','coupe'])}<label>${h(T('power'))} (${h(T('powerUnit'))})<input name="power" type="number" min="1" max="2000" required></label><label>${h(S('engineName'))}<input name="engineName" maxlength="80" autocomplete="off" placeholder="${h(S('engineInfo'))}"><small class="helper" id="engineReferenceInfo"></small></label><label>${h(S('engineCapacity'))}<input name="engineCapacity" type="number" min="0" max="12000" inputmode="numeric" placeholder="cm³"></label><label>${h(T('price'))} (€)<input name="price" type="number" min="1" max="999999999" required></label>${chooser('sellerType',dealerApproved?['privateSeller','dealer']:['privateSeller'])}${!dealerApproved&&!state.user.isPreview?`<p class="helper">${h(L('dealerListingHint'))}</p>`:''}<label>${h(T('country'))}<select name="country" required>${cs}</select></label><div class="sell-place"><label for="sellCity">${h(T('location'))}</label><input id="sellCity" name="city" maxlength="90" autocomplete="off" required aria-describedby="sellPlaceStatus"><input name="placeId" type="hidden"><div id="sellPlaces" class="place-results hidden"></div><p id="sellPlaceStatus" class="helper" role="status"></p></div><label>${h(L('customsInListingCountry'))}<select name="customsStatus">
 <option value="unknown">${h(L('customsUnknown'))}</option><option value="cleared">${h(L('customsCleared'))}</option>
 <option value="importRequired">${h(L('customsRequired'))}</option></select></label><label>${h(T('carCondition'))}<select name="condition"><option value="used">${h(T('conditionUsed'))}</option><option value="new">${h(T('conditionNew'))}</option></select></label><label>${h(F('accidentCar'))}<select name="accidentStatus" required><option value="unknown">${h(F('accidentUnknown'))}</option><option value="no">${h(F('accidentNo'))}</option><option value="yes">${h(F('accidentYes'))}</option></select></label><label class="full-span">${h(F('conditionShort'))}<input name="conditionNote" maxlength="240" placeholder="${h(F('conditionShortHint'))}"></label><label class="full-span">${h(X('serviceHistory'))}<textarea name="serviceHistory" maxlength="500" rows="3" placeholder="${h(X('sellerClaims'))}"></textarea></label><label class="full-span">${h(X('tuningDetails'))}<textarea name="modificationNotes" maxlength="500" rows="3" placeholder="${h(X('sellerClaims'))}"></textarea></label><label class="full-span">${h(X('documentNotes'))}<textarea name="documentNotes" maxlength="240" rows="2" placeholder="${h(X('notVerified'))}"></textarea></label><label class="full-span">${h(T('vehicleDescription'))}<textarea name="description" required minlength="15" maxlength="3000"></textarea></label><label class="full-span">${icon('camera')} ${h(state.user.isPreview?F('optionalPhoto'):T('listingPhotos'))}<input id="sellImages" name="images" type="file" accept="image/jpeg,image/png,image/webp" ${state.user.isPreview||editing?'':'required'} multiple></label><fieldset class="market-listing-section full-span"><legend>${h(L('photoDetails'))}</legend><p>${h(L('photoGuide'))}</p><div class="market-photo-fields" id="marketPhotoFields"></div></fieldset>${marketUI.batteryFields(existing?.batteryReport||{})}${smartSpecControls(existing)}${warrantyControl(existing)}<div class="full-span"><p class="helper" id="sellNote" role="status"></p><button id="sellSubmit" type="submit" class="primary-btn full-width">${h(state.user.isPreview?F('savePreviewCar'):T('publish'))}</button></div></form>`);const form=$('sellForm');
 if(!editing&&dealerApproved)form.elements.sellerType.value='dealer';
 if(existing){
  for(const name of ['make','model','modelExtension','year','mileage','power','engineName','engineCapacity','price','fuel','transmission','body','sellerType','country','city','placeId','customsStatus','condition','accidentStatus','conditionNote','serviceHistory','modificationNotes','documentNotes','description']){
   const el=form.elements.namedItem(name);if(el&&existing[name]!==undefined&&(name!=='sellerType'||existing.sellerType!=='dealer'||dealerApproved))el.value=String(existing[name]);
  }
  if(existing.customsCountry!==existing.country)form.elements.customsStatus.value='unknown';
  $('sellImages').required=false;
  $('sellImages').closest('label').classList.add('hidden'); // Photos remain unchanged when editing.
  $('sellSubmit').textContent=W('editAd');
 }
 const renderEngineReference=()=>{const rows=engineReferences(form.elements.make.value,form.elements.model.value,form.elements.year.value);const result=rows.length?rows.map(r=>[r.litres&&r.litres+' L',r.cylinders&&r.cylinders+' cyl',r.fuel].filter(Boolean).join(' · ')).join(' / '):L('engineReferenceEmpty');$('engineReferenceInfo').textContent=L('engineReferenceTitle')+' — '+result+' — '+L('engineReferenceNote');const eu=eeaEngineRows(EEA_ENGINE_SNAPSHOT,resolveCarMake(form.elements.make.value),form.elements.model.value,form.elements.year.value);if(eu.length)$('engineReferenceInfo').textContent+='\n\n'+L('eeaReferenceTitle')+' '+EEA_ENGINE_SNAPSHOT.source.registrationYear+' — '+eu.map(r=>[r.capacityCm3&&r.capacityCm3+' cm³',r.powerKw&&r.powerKw+' kW',r.fuelSource].filter(Boolean).join(' · ')).join(' / ')+' — '+L('eeaReferenceNote');};for(const name of ['make','model','year']){form.elements[name].addEventListener('input',renderEngineReference);form.elements[name].addEventListener('change',renderEngineReference);}renderEngineReference();
 const photos=$('sellImages');
 const attachmentCount=existing?.images?.length||(existing?.image?1:0);
 const photoFields=$('marketPhotoFields');
 if(existing)photoFields.innerHTML=marketUI.photoFields(attachmentCount,existing);
 else {
  const limit=state.user.isPreview?1:6;
  let selected=[];
  const captions=new Map();
  const snapshot=()=>{
   selected.forEach((file,index)=>{
    const kind=form.elements.namedItem('photoKind'+index),note=form.elements.namedItem('photoNote'+index);
    if(kind&&note)captions.set(file,{kind:kind.value,note:note.value});
   });
  };
  function renderSelection(){
   const details=Object.fromEntries(selected.map((file,index)=>[index,captions.get(file)||{}]));
   photoFields.innerHTML=marketUI.photoFields(Math.min(selected.length,limit),{photoDetails:details},selected.map(file=>file.name));
   [...photoFields.querySelectorAll('.market-photo-slot')].forEach((row,index)=>{
    const source=selected[index],detail=captions.get(source);
    if(detail){form.elements.namedItem('photoKind'+index).value=detail.kind;form.elements.namedItem('photoNote'+index).value=detail.note;}
    if(index===0){const legend=row.querySelector('legend');legend.textContent+=' · '+L('photoCover');}
    const picture=document.createElement('img');picture.className='photo-order-thumb';picture.width=144;picture.height=108;picture.alt=L('photoNumber')+' '+(index+1);
    const quality=document.createElement('p');quality.className='helper';quality.setAttribute('role','status');
    const url=URL.createObjectURL(source);picture.onload=()=>{if(picture.naturalWidth<640||picture.naturalHeight<480)quality.textContent=L('photoLowResolution');URL.revokeObjectURL(url);};picture.onerror=()=>{quality.textContent=L('photoProcessingFailed');URL.revokeObjectURL(url);};picture.src=url;row.append(picture,quality);
    const actions=document.createElement('div');actions.className='detail-actions';
    const action=(label,symbol,disabled,run)=>{
     const b=document.createElement('button');b.type='button';b.className='outline-btn';b.textContent=symbol;b.setAttribute('aria-label',label+' '+(index+1));b.disabled=disabled;
     b.addEventListener('click',run);actions.append(b);
    };
    const move=to=>{const next=[...selected];const [file]=next.splice(index,1);next.splice(to,0,file);apply(next);};
    action(L('photoMoveUp'),'↑',index===0,()=>move(index-1));
    action(L('photoMoveDown'),'↓',index===selected.length-1,()=>move(index+1));
    action(L('removeCompanyPhoto'),L('removeCompanyPhoto'),false,()=>apply(selected.filter((_,i)=>i!==index)));
    action(L('replacePhoto'),L('replacePhoto'),false,()=>chooseFiles(false,files=>{if(selected[index]===source&&files[0]){const next=[...selected];next[index]=files[0];apply(next);}}));
    const transform=async(operation,margins=null)=>{
     const controls=[...actions.querySelectorAll('button')];controls.forEach(b=>b.disabled=true);
     try{const blob=await sanitizedListingPhoto(source,operation,margins);if(!row.isConnected||selected[index]!==source||row.closest('[inert], [hidden]')){controls.forEach((b,i)=>b.disabled=i===0&&index===0||i===1&&index===selected.length-1);return;}
      const edited=new File([blob],source.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'});
      snapshot();captions.set(edited,captions.get(source));const next=[...selected];next[index]=edited;apply(next);
     }catch{if(row.isConnected){quality.textContent=L('photoProcessingFailed');controls.forEach((b,i)=>b.disabled=i===0&&index===0||i===1&&index===selected.length-1);}}
    };
    action(L('photoRotate'),L('photoRotate'),false,()=>transform('rotate'));
    action(L('photoCrop'),L('photoCrop'),false,()=>{
     if(row.querySelector('[data-free-crop]'))return;
     const editor=document.createElement('div');editor.dataset.freeCrop='true';editor.className='form-stack';
     const canvas=document.createElement('canvas');canvas.width=320;canvas.height=200;canvas.style.maxWidth='100%';canvas.setAttribute('aria-label',L('photoCrop'));editor.append(canvas);
     const controls=[...actions.querySelectorAll('button')];controls.forEach(b=>b.disabled=true);
     const reset=()=>{editor.remove();if(row.isConnected)controls.forEach((b,i)=>b.disabled=i===0&&index===0||i===1&&index===selected.length-1);};
     const img=new Image(),margins=[0,0,0,0],inputs=[],values=[];
     const draw=()=>{if(!img.naturalWidth)return;const crop=freePhotoCropBounds(img.naturalWidth,img.naturalHeight,margins);const ctx=canvas.getContext('2d');if(!ctx)return;ctx.clearRect(0,0,320,200);const scale=Math.min(320/crop.width,200/crop.height);const w=crop.width*scale,h=crop.height*scale;ctx.drawImage(img,crop.x,crop.y,crop.width,crop.height,(320-w)/2,(200-h)/2,w,h);};
     ['photoCropLeft','photoCropTop','photoCropRight','photoCropBottom'].forEach((key,i)=>{
      const label=document.createElement('label');const value=document.createElement('span');values.push(value);value.textContent=L(key)+' 0%';label.append(value);
      const input=document.createElement('input');input.type='range';input.min='0';input.max='95';input.step='1';input.value='0';input.setAttribute('aria-label',L(key));inputs.push(input);
      input.oninput=()=>{margins[i]=Math.min(Number(input.value),95-margins[(i+2)%4]);input.value=String(margins[i]);value.textContent=L(key)+' '+margins[i]+'%';draw();};
      label.append(input);editor.append(label);
     });
     const save=document.createElement('button');save.type='button';save.className='primary-btn';save.textContent=L('saveChanges');save.disabled=true;
     const cancel=document.createElement('button');cancel.type='button';cancel.className='outline-btn';cancel.textContent=L('cancel');cancel.onclick=reset;
     save.onclick=()=>{if(!editor.isConnected||selected[index]!==source)return;const selection=[...margins];reset();void transform('freeCrop',selection);};
     editor.append(save,cancel);row.append(editor);
     const cropUrl=URL.createObjectURL(source);
     img.onload=()=>{URL.revokeObjectURL(cropUrl);if(!editor.isConnected)return;if(img.naturalWidth*img.naturalHeight>40000000){reset();quality.textContent=L('photoProcessingFailed');return;}draw();save.disabled=false;};
     img.onerror=()=>{URL.revokeObjectURL(cropUrl);reset();quality.textContent=L('photoProcessingFailed');};img.src=cropUrl;
    });
    row.append(actions);
   });
   if(selected.length<limit){
    const add=document.createElement('button');add.type='button';add.className='outline-btn';add.textContent=L('addListingPhoto');
    add.addEventListener('click',()=>chooseFiles(true,files=>apply([...selected,...files])));photoFields.append(add);
   }
   const drop=document.createElement('p');drop.className='helper';drop.textContent=L('photoDrop');photoFields.append(drop);
   if(limbaScanEnabled&&!state.user.isPreview&&selected.length){
    const scanPanel=document.createElement('div');scanPanel.className='form-stack';
    const scanButton=document.createElement('button');scanButton.type='button';scanButton.className='outline-btn';scanButton.innerHTML=icon('scan')+' Limba Scan';scanPanel.append(scanButton);
    const output=document.createElement('div');output.setAttribute('aria-live','polite');scanPanel.append(output);photoFields.append(scanPanel);
    const uid=state.user.uid,selection=[...selected];
    const current=()=>scanPanel.isConnected&&limbaScanEnabled&&state.user?.uid===uid&&selection.length===selected.length&&selection.every((f,i)=>f===selected[i]);
    scanButton.onclick=async()=>{
     if(!current()||scanButton.disabled)return;
     scanButton.disabled=true;output.textContent=L('loading');
     const samples=[];
      const fresh=async()=>{try{const m=state.fb.modules,s=await m.getDocFromServer(m.doc(state.fb.db,'marketplaceRelease','v1_9'));return current()&&s.data()?.limbaScanEnabled===true;}catch{return false;}};
     try{
       if(!await fresh()){output.replaceChildren();return;}
       for(const file of selection){if(!current())return;try{samples.push(await scanPhoto(file));}catch{samples.push(null);}}
      if(!await fresh()){output.replaceChildren();return;}output.replaceChildren();
      const note=document.createElement('p');note.textContent=L('scanDisclaimer');output.append(note);
      for(let i=0;i<samples.length;i++){
       const sample=samples[i],issues=sample?[...sample.issues]:['scanUnreadable'];
       if(sample&&samples.slice(0,i).some(other=>other&&scanSimilar(sample,other)))issues.push('scanDuplicate');
       const row=document.createElement('p');row.textContent=L('photoNumber')+' '+(i+1)+': '+(issues.length?issues.map(key=>L(key)).join(' · '):L('scanNoHints'));output.append(row);
      }
      const heading=document.createElement('p');heading.textContent=L('scanManual');output.append(heading);
      const selectedViews=new Set(),missing=document.createElement('p');
      const refresh=()=>{const absent=scanMissing([...selectedViews]);missing.textContent=L('scanMissing')+': '+(absent.length?absent.map(key=>L(key)).join(', '):L('scanComplete'));};
      for(const key of scanViews){const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.onchange=()=>{if(check.checked)selectedViews.add(key);else selectedViews.delete(key);refresh();};label.append(check,document.createTextNode(L(key)));output.append(label);}
      refresh();output.append(missing);
      const ack=document.createElement('button');ack.type='button';ack.className='outline-btn';ack.textContent=L('scanAcknowledge');ack.onclick=()=>{if(current())output.replaceChildren();};output.append(ack);
     }finally{samples.forEach(s=>{if(s){s.gray.fill(0);s.colors.fill(0);s.digest=null;}});if(current())scanButton.disabled=false;}
    };
   }
  }
  function chooseFiles(multiple,onFiles){
   const picker=document.createElement('input');picker.type='file';picker.accept=photos.accept;picker.multiple=multiple;
   picker.addEventListener('change',()=>{if(form.isConnected&&!photoFields.closest('[inert], [hidden]'))onFiles([...picker.files]);},{once:true});picker.click();
  }
  function apply(next){
   if(!form.isConnected)return;
   if(next.length>limit||next.some(file=>file.size<1||file.size>(limit===1?800000:5*1024*1024)||!['image/jpeg','image/png','image/webp'].includes(file.type))){form.querySelector('#sellNote').textContent=T('fileError');return;}
   snapshot();
   try{const transfer=new DataTransfer();next.forEach(file=>transfer.items.add(file));photos.files=transfer.files;}
   catch{form.querySelector('#sellNote').textContent=L('featureUnavailable');return;}
   selected=next;for(const file of captions.keys())if(!selected.includes(file))captions.delete(file);
   photos.setCustomValidity('');renderSelection();form.dispatchEvent(new Event('draft-photo-selection'));
  }
  photos.addEventListener('change',()=>{
   const incoming=Array.from(photos.files||[]);
   const invalid=incoming.length>limit||incoming.some(file=>file.size<1||file.size>(limit===1?800000:5*1024*1024)||!['image/jpeg','image/png','image/webp'].includes(file.type));
   if(invalid){
    try{const transfer=new DataTransfer();selected.forEach(file=>transfer.items.add(file));photos.files=transfer.files;}
    catch{photos.value='';selected=[];captions.clear();renderSelection();}
    form.querySelector('#sellNote').textContent=T('fileError');return;
   }
   snapshot();selected=incoming;for(const file of captions.keys())if(!selected.includes(file))captions.delete(file);renderSelection();form.dispatchEvent(new Event('draft-photo-selection'));
  });
  photoFields.addEventListener('dragover',event=>{if(event.dataTransfer?.types.includes('Files'))event.preventDefault();});
  photoFields.addEventListener('drop',event=>{if(!event.dataTransfer?.files.length)return;event.preventDefault();apply([...selected,...event.dataTransfer.files]);});
  renderSelection();
 }
 const fuel=form.elements.fuel;
 const report=$('marketBatteryFields');
 const refreshBattery=()=>{
  const electric=fuel.value==='electric';
  report.classList.toggle('hidden',!electric);
  report.disabled=!electric;
 };
 fuel.addEventListener('change',refreshBattery);refreshBattery();
 const updateSellModels=()=>{$('sellModelOptions').innerHTML=modelSuggestions($('sellMake').value,state.listings).map(v=>`<option value="${h(v)}"></option>`).join('');sellCatalogChooser?.refresh('sellModel')};$('sellMake').addEventListener('input',updateSellModels);updateSellModels();sellCatalogChooser?.destroy();sellCatalogChooser=setupCatalogChooser(['sellMake','sellModel']);form.dataset.editId=existing?.id||'';
 const place=form.elements.placeId;
 const setPlace=value=>{
  place.value=value;
  place.dispatchEvent(new Event('input',{bubbles:true}));
 };
 const clearChoices=bindPlaces({input:$('sellCity'),results:$('sellPlaces'),status:$('sellPlaceStatus'),
  country:()=>form.elements.country.value,choose:value=>setPlace(value.id),changed:()=>setPlace('')});
 form.elements.country.addEventListener('change',()=>{
  form.elements.customsStatus.value='unknown';
  setPlace('');clearChoices();
 });
 if(!editing)listingWizard=mountListingWizard(form,{state,L,T,preview:state.user.isPreview,onRestored:()=>{clearChoices();renderEngineReference();},sanitizePhoto:sanitizedListingPhoto});
 form.addEventListener('submit',publishCar);
}
async function publishCar(e){e.preventDefault();const form=e.currentTarget;const fd=new FormData(form),wizard=listingWizard,user=state.user,fb=state.fb;const editing=Boolean(form.dataset.editId);const existing=editing?state.listings.find(x=>x.id===form.dataset.editId):null;
 if(!user||!form.isConnected||form.dataset.publishing==='true')return;
 const currentEditor=()=>form.isConnected&&state.user?.uid===user.uid&&Boolean(state.user?.isPreview)===Boolean(user.isPreview);
 const files=Array.from(form.elements.images.files||[]);const allowed=['image/jpeg','image/png','image/webp'];if((!state.user?.isPreview&&!editing&&!files.length)||files.length>(state.user?.isPreview?1:6)||files.some(x=>!allowed.includes(x.type)||x.size>(state.user?.isPreview?800000:5*1024*1024))){return $('sellNote').textContent=T('fileError')}
 const attachmentCount=existing?.images?.length||(existing?.image?1:0);
 const photoDetails=listingPhotoDetailsFromForm(fd,editing?attachmentCount:files.length);
 const batteryReport=listingBatteryFromForm(fd);
 if(batteryReport===false)return $('sellNote').textContent=L('batteryInvalid');
 const optionalSpecs=smartListingFields(form,existing,fd);if(optionalSpecs===null)return $('sellNote').textContent=T('invalidPrice');
 if(form.elements.namedItem('warrantyStatus')){const warranty=String(fd.get('warrantyStatus'));if(!['unknown','yes','no'].includes(warranty))return;optionalSpecs.warrantyStatus=warranty;}
 const extras={...(Object.keys(photoDetails).length?{photoDetails}:{}),...(batteryReport?{batteryReport}:{}),...optionalSpecs};
 const make=resolveCarMake(fd.get('make'));const model=String(fd.get('model')||'').trim();const modelExtension=String(fd.get('modelExtension')||'').trim().replace(/\s+/g,' ');const fullTitle=[make,model,modelExtension].filter(Boolean).join(' ');if(!validCarMake(make)||!model||model.length>65||modelExtension.length>40||fullTitle.length>110){return $('sellNote').textContent=T('brandRequired')}const priceValue=Number(fd.get('price'));const year=Number(fd.get('year'));const mileage=Number(fd.get('mileage'));const power=Number(fd.get('power'));const engineName=String(fd.get('engineName')||'').trim();const rawCapacity=String(fd.get('engineCapacity')||'').trim();const engineCapacity=rawCapacity===''?null:Number(rawCapacity);if(engineName.length>80||(engineCapacity!==null&&(!Number.isInteger(engineCapacity)||engineCapacity<0||engineCapacity>12000)))return $('sellNote').textContent=T('invalidPrice');if(!Number.isInteger(priceValue)||priceValue<1||priceValue>999999999||!Number.isInteger(mileage)||mileage<0||mileage>1500000||!Number.isInteger(power)||power<1||power>2000||year<1950||year>new Date().getFullYear()+1)return $('sellNote').textContent=T('invalidPrice');const passportFields=Object.fromEntries(['serviceHistory','modificationNotes','documentNotes'].map(k=>[k,String(fd.get(k)||'').trim()]));const engineFields={engineName,engineCapacity};const submit=$('sellSubmit');form.dataset.publishing='true';submit.disabled=true;submit.textContent=L('loading');
 const uploadMeter=document.createElement('progress');uploadMeter.className='wizard-progress';uploadMeter.hidden=true;uploadMeter.max=Math.max(1,files.length);uploadMeter.value=0;uploadMeter.setAttribute('aria-label',L('photoNumber'));submit.before(uploadMeter);
 const uploadStatus=(completed)=>{if(!form.isConnected)return;uploadMeter.hidden=false;uploadMeter.value=completed;form.querySelector('#sellNote').textContent=L('loading')+' '+completed+' / '+files.length;};
 const uploadedRefs=[];let expected,listingDocument,listingData,commitAttempted=false,publishError;try{
 const requestedCustoms=String(fd.get('customsStatus')||'unknown');
 const customsStatus=['cleared','importRequired'].includes(requestedCustoms)?requestedCustoms:'unknown';
 if(user.isPreview){const photo=files[0]?await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(files[0])}):(existing?.image||'assets/limba/icons/car.png');if(!currentEditor())return;const item={id:existing?.id||'preview-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),category:'vehicles',uid:state.user.uid,isPreview:true,isDemo:true,status:'active',createdAt:Date.now(),title:fullTitle,description:String(fd.get('description')).trim(),price:priceValue,country:String(fd.get('country')),city:String(fd.get('city')).trim(),customsStatus,customsCountry:String(fd.get('country')),condition:String(fd.get('condition')),contactEmail:'',image:photo,images:[photo],make,model,modelExtension,year,mileage,power,...engineFields,fuel:String(fd.get('fuel')),transmission:String(fd.get('transmission')),body:String(fd.get('body')),sellerType:String(fd.get('sellerType')),accidentStatus:String(fd.get('accidentStatus')),conditionNote:String(fd.get('conditionNote')||'').trim(),...passportFields,...extras};state.listings=state.listings.filter(x=>x.id!==item.id);state.listings.unshift(item);
 persist('previewCars',state.listings.filter(x=>x.isPreview));wizard?.completePreview();closeModal({replaceHistory:true});toast(F('previewSaved'));showView('mine');return}
 const {db,storage,modules:m}=fb;
 const fields={title:fullTitle,description:String(fd.get('description')).trim(),price:priceValue,country:String(fd.get('country')),city:String(fd.get('city')).trim(),customsStatus,customsCountry:String(fd.get('country')),condition:String(fd.get('condition')),contactEmail:'',make,model,modelExtension,year,mileage,power,...engineFields,fuel:String(fd.get('fuel')),transmission:String(fd.get('transmission')),body:String(fd.get('body')),sellerType:String(fd.get('sellerType')),accidentStatus:String(fd.get('accidentStatus')),conditionNote:String(fd.get('conditionNote')||'').trim(),...passportFields,...extras};
 const placeId=String(fd.get('placeId')||'');
 if(/^gn-\d{1,10}$/.test(placeId))fields.placeId=placeId;
 else if(existing?.placeId)fields.placeId=m.deleteField();
 if(!modelExtension){
   if(existing?.modelExtension)fields.modelExtension=m.deleteField();
   else delete fields.modelExtension;
 }
 for(const k of ['serviceHistory','modificationNotes','documentNotes','engineName']){
  if(!(passportFields[k]||engineFields[k])){if(existing?.[k])fields[k]=m.deleteField();else delete fields[k]}
 }
 if(engineCapacity===null){if(existing?.engineCapacity!==undefined&&existing?.engineCapacity!==null)fields.engineCapacity=m.deleteField();else delete fields.engineCapacity}
 if(existing){
  if(!currentEditor()||existing.uid!==user.uid)throw Error('Not listing owner');
  for(const [key,value] of Object.entries(optionalSpecs))if(value===null)fields[key]=m.deleteField();
  if(existing.photoDetails&&!extras.photoDetails)fields.photoDetails=m.deleteField();
  if(existing.batteryReport&&!extras.batteryReport)fields.batteryReport=m.deleteField();
  await m.updateDoc(m.doc(db,'listings',existing.id),fields);
  if(!currentEditor())return;
  Object.assign(existing,{...fields,modelExtension,...passportFields,...engineFields,...extras});
  if(!extras.photoDetails)delete existing.photoDetails;
  if(!extras.batteryReport)delete existing.batteryReport;for(const [key,value] of Object.entries(optionalSpecs))if(value===null)delete existing[key];renderAll();closeModal({replaceHistory:true});toast(W('editAd'));showView('mine');return;
 }
 const uid=user.uid;
 expected=await wizard.preparePublish();
 const secure=await useSecureMarketplace();
 if(!secure)throw new Error('Secure listing upload unavailable');
 if(!currentEditor())throw new Error('Account or editor changed');
 let images;
 if(secure){
  const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  const prepared=[];let reservationPayload={count:files.length};
  if(listingUploadResumeEnabled){
   for(const file of files){if(!currentEditor())throw Error('Account or editor changed');prepared.push(await sanitizedListingPhoto(file));}
   const manifest=await Promise.all(prepared.map(async blob=>sha(await blob.arrayBuffer())));
   const bucket=Math.floor(Date.now()/3600000);
   const keyFor=hour=>sha(new TextEncoder().encode(JSON.stringify([expected.draftId,expected.revision,manifest,hour])));
   const [resumeKey,previousResumeKey]=await Promise.all([keyFor(bucket),keyFor(bucket-1)]);
   reservationPayload={...reservationPayload,resumeKey,previousResumeKey,manifest};
   if(listingUploadChunkEnabled){
    reservationPayload.chunkManifest=await Promise.all(prepared.map(async blob=>{
     const hashes=[];for(let offset=0;offset<blob.size;offset+=512*1024){if(!currentEditor())throw Error('Account or editor changed');hashes.push(await sha(await blob.slice(offset,offset+512*1024).arrayBuffer()));}
     return {size:blob.size,hashes};
    }));
   }
  }
  if(!currentEditor())throw Error('Account or editor changed');
  const reservation=await callSecureMarketplace('reserveListingUpload',reservationPayload);
  const {listingId}=reservation;if(typeof listingId!=='string'||!(/^[A-Za-z0-9_-]{1,128}$/.test(listingId)))throw Error('Upload unavailable');
  const completed=new Set(listingUploadResumeEnabled&&Array.isArray(reservation.uploadedSlots)?reservation.uploadedSlots.filter(x=>Number.isInteger(x)&&x>=0&&x<files.length):[]);
  images=reservation.images;
  listingDocument=m.doc(db,'listings',listingId);
  for(const [slot,file] of files.entries()){
   if(!currentEditor())throw new Error('Account or editor changed');
   if(completed.has(slot)){uploadStatus(slot+1);continue;}
   uploadStatus(slot);
   const clean=prepared[slot]||await sanitizedListingPhoto(file);
   if(!currentEditor())throw new Error('Account or editor changed');
   const encode=blob=>new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).split(',')[1]);
    reader.onerror=reject;
    reader.readAsDataURL(blob);
   });
   if(reservation.chunked===true&&reservationPayload.chunkManifest){
    const acknowledged=reservation.uploadedChunks?.[slot];
    const spec=reservationPayload.chunkManifest[slot];
    const skip=new Set(Array.isArray(acknowledged)?acknowledged.filter(i=>Number.isInteger(i)&&i>=0&&i<spec.hashes.length):[]);
    for(let index=0;index<spec.hashes.length;index++){
     if(!currentEditor())throw Error('Account or editor changed');
     if(skip.has(index))continue;
     const base64=await encode(clean.slice(index*512*1024,(index+1)*512*1024));
     if(!currentEditor())throw Error('Account or editor changed');
     const ack=await callSecureMarketplace('uploadListingPhoto',{listingId,slot,action:'chunk',index,base64});
     if(ack.acknowledged!==index)throw Error('Chunk acknowledgement missing');
    }
    if(!currentEditor())throw Error('Account or editor changed');
    ({images}=await callSecureMarketplace('uploadListingPhoto',{listingId,slot,action:'finish'}));
   }else{
    const base64=await encode(clean);
    if(!currentEditor())throw new Error('Account or editor changed');
    ({images}=await callSecureMarketplace('uploadListingPhoto',{listingId,slot,mimeType:clean.type,base64}));
   }
   uploadStatus(slot+1);
  }
  if(!Array.isArray(images)||images.length!==files.length)throw new Error('Photo validation incomplete');
 }else{
  listingDocument=m.doc(m.collection(db,'listings'));
  images=[];
  for(const [slot,file] of files.entries()){
   const extension=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
   if(state.user?.uid!==uid)throw new Error('Account changed');
   const ref=m.ref(storage,`listings/${uid}/${listingDocument.id}/${slot}.${extension}`);
   await m.uploadBytes(ref,file,{contentType:file.type});
   uploadedRefs.push(ref);
   images.push(await m.getDownloadURL(ref));
  }
 }
 if(!currentEditor())throw new Error('Account or editor changed');
 listingData={category:'vehicles',uid,status:'active',createdAt:m.serverTimestamp(),...fields,image:images[0],images};
 commitAttempted=true;
 await m.runTransaction(db,async transaction=>{
  if(!currentEditor())throw new Error('Account or editor changed');
  await wizard.markPublished(transaction,expected,listingDocument.id);
  transaction.set(listingDocument,listingData);
  if(secure)transaction.update(m.doc(db,'listingUploads',listingDocument.id),{used:true});
 });
 finishPublication(form,wizard,expected,listingDocument.id,listingData);
 }catch(error){
  publishError=error;
  console.error('post failed',error);
  const outcome=commitAttempted?await wizard.commitStatus(expected,listingDocument.id):'open';
  if(outcome==='published'){
   publishError=null;
   finishPublication(form,wizard,expected,listingDocument.id,listingData);
  }else{
   if(outcome==='open')await Promise.allSettled(uploadedRefs.map(ref=>fb.modules.deleteObject(ref)));
   if(form.isConnected&&error.code!=='listing-draft-conflict'){
    form.querySelector('#sellNote').textContent=outcome==='unknown'?L('draftPublishUncertain'):expected?T('uploadFailed'):wizard?L('draftRetry'):T('uploadFailed');
   }
  }
 }finally{
  wizard?.releasePublish(publishError);
  uploadMeter.remove();delete form.dataset.publishing;
  submit.disabled=false;submit.textContent=editing?W('editAd'):T('publish');
 }
}
function finishPublication(form,wizard,expected,id,data){
 wizard.acceptPublished(expected,id);
 if(state.user?.uid!==data.uid)return;
 const listing={...data,id,createdAt:Date.now()};
 serverOwned=[listing,...serverOwned.filter(car=>car.id!==id)];
 mergeListings();
 marketplaceSearch.refresh({force:true});
 if(form.isConnected){
  closeModal({replaceHistory:true});
  toast(T('carPublished'));
  showView('mine');
 }
}
async function updateListingStatus(id,status){
 const item=state.listings.find(x=>x.id===id);
 if(!item||!state.user||item.uid!==state.user.uid||!['active','paused','sold'].includes(status))return;
 if(item.isPreview){
  item.status=status;persist('previewCars',state.listings.filter(x=>x.isPreview));renderAll();return;
 }
 if(!state.fb)return;
 try{await state.fb.modules.updateDoc(state.fb.modules.doc(state.fb.db,'listings',id),{status});item.status=status;renderAll()}
 catch(e){console.error(e);toast(T('uploadFailed'))}
}
async function removeListing(id){const x=state.listings.find(y=>y.id===id);if(!x||!state.user||x.uid!==state.user.uid)return;if(!window.confirm(T('removeConfirm')))return;if(x.isPreview){state.listings=state.listings.filter(y=>y.id!==id);persist('previewCars',state.listings.filter(y=>y.isPreview));renderAll();toast(T('removedMessage'));return}if(!state.fb)return;try{const {db,storage,modules:m}=state.fb;await m.deleteDoc(m.doc(db,'listings',id));state.listings=state.listings.filter(y=>y.id!==id);renderAll();toast(T('removedMessage'));for(const u of (x.images||[])){try{await m.deleteObject(m.ref(storage,u))}catch(e){if(e.code!=='storage/unauthorized')console.warn('image cleanup',e)}}}catch(e){toast(T('uploadFailed'))}}
async function useSecureMarketplace(){
 const {db,modules}=state.fb;
 try{
  const snapshot=await modules.getDocFromServer(modules.doc(db,'marketplaceSecurity','enforcement'));
  const config=snapshot.data();
  return config?.pipelineEnabled===true||config?.requirePipeline===true;
 }catch(error){
  // GitHub Pages can update before the production rules expose this rollout document.
  if(error.code==='permission-denied')return false;
  throw error;
 }
}
async function callSecureMarketplace(name,data){
 const {secureFunctions,modules}=state.fb;
 if(!secureFunctions)throw new Error('Marketplace service unavailable');
 return (await modules.httpsCallable(secureFunctions,name,{timeout:130000})(data)).data;
}
let firebaseConnection=null;
function connectFirebase(){
 if(state.firebaseReady)return Promise.resolve(true);
 if(!firebaseConnection)firebaseConnection=startFirebase().finally(()=>{firebaseConnection=null});
 return firebaseConnection;
}
async function startFirebase(){const conf=window.LIMBA_FIREBASE_CONFIG || window.LUMA_FIREBASE_CONFIG;if(!conf?.apiKey||!conf?.projectId)return false;try{
 const base='https://www.gstatic.com/firebasejs/12.6.0/';
 const [app,auth,db,storage,functions]=await Promise.all([
  ...['firebase-app.js','firebase-auth.js','firebase-firestore.js','firebase-storage.js'].map(module=>import(base+module)),
  import(base+'firebase-functions.js').catch(()=>null)
 ]);
 const init=app.getApps().length?app.getApp():app.initializeApp(conf);
 if(conf.recaptchaEnterpriseSiteKey){
  try{
   const {initializeAppCheck,ReCaptchaEnterpriseProvider}=await import(base+'firebase-app-check.js');
   initializeAppCheck(init,{
    provider:new ReCaptchaEnterpriseProvider(conf.recaptchaEnterpriseSiteKey),
    isTokenAutoRefreshEnabled:true
   });
  }catch(error){console.warn('Firebase App Check initialization',error.code||error.name)}
 }
 const modules={...auth,...db,...storage,...functions};
 state.fb={auth:auth.getAuth(init),db:db.getFirestore(init),storage:storage.getStorage(init),
  functions:functions?.getFunctions(init,'europe-west1')||null,
  secureFunctions:functions?.getFunctions(init,'europe-west6')||null,modules};
 const rulePhotoReader=installRulePhotoReader(()=>state.fb);
 state.firebaseReady=true;
 auth.onAuthStateChanged(state.fb.auth,async user=>{
  if(!user&&state.user?.isPreview)return;
  const generation=++accountLoad;
  unsubscribeOwned?.();unsubscribeOwned=null;serverOwned=[];
  unsubscribeSearches?.();unsubscribeSearches=null;
  unsubscribeFavorites?.();unsubscribeFavorites=null;
  const guestCountries=!state.user?[...state.countries]:[];
  if(state.user?.uid!==user?.uid && $('privacyStatus'))closeModal();
  if(state.user?.uid!==user?.uid)rulePhotoReader.reset();
  switchAccount(user);
  // Remove previous-account private listings before any asynchronous profile read.
  mergeListings();
  marketplaceSearch.refresh();
  if(user){
   try{await user.reload()}catch{}
   if(generation!==accountLoad||state.user?.uid!==user.uid)return;
   void dealerUI.submitVerified(user);
   if(pendingContact)void resumeContact();
   try{
    const [favoriteSnap,prefs]=await Promise.all([
     db.getDocs(db.collection(state.fb.db,'users',user.uid,'favorites')),
     db.getDoc(db.doc(state.fb.db,'users',user.uid,'data','preferences'))
    ]);
    if(generation!==accountLoad||state.user?.uid!==user.uid)return;
    state.favorites=favoriteSnap.docs.map(d=>d.id);
    if(prefs.exists()){
     state.countries=(Array.isArray(prefs.data().countries)?prefs.data().countries:[]).filter(x=>COUNTRIES.some(c=>c[0]===x));
    }else{
     // Transfer guest selection only when no server-side preference exists.
     const initial=state.countries.length?state.countries:guestCountries;
     state.countries=[...new Set(initial)].filter(code=>COUNTRIES.some(([valid])=>valid===code));
     if(state.countries.length)await saveCountries({notify:false});
    }
   }catch(err){console.warn('account load',err)}
   if(generation!==accountLoad||state.user?.uid!==user.uid)return;
   persistAccount('favorites',state.favorites);persistAccount('countries',state.countries);
   unsubscribeFavorites=db.onSnapshot(db.collection(state.fb.db,'users',user.uid,'favorites'),snapshot=>{
    if(generation!==accountLoad||state.user?.uid!==user.uid||snapshot.metadata.fromCache)return;
    state.favorites=snapshot.docs.map(d=>d.id);
    for(const id of favoriteCars.keys())if(!state.favorites.includes(id))favoriteCars.delete(id);
    persistAccount('favorites',state.favorites);mergeListings();void hydrateFavorites(generation);
   },err=>console.warn('favorites listener',err));
   unsubscribeSearches=db.onSnapshot(db.doc(state.fb.db,'users',user.uid,'data','searches'),snapshot=>{
    if(generation!==accountLoad||state.user?.uid!==user.uid||!snapshot.exists()||snapshot.metadata.hasPendingWrites)return;
    state.searches=normalizeSavedSearches(snapshot.data().items);
    persistAccount('searches',state.searches);
    renderSavedSearches();renderDashboard();renderProfile();
   },err=>console.warn('saved searches',err));
   const ownQuery=db.query(db.collection(state.fb.db,'listings'),db.where('uid','==',user.uid),db.limit(100));
   unsubscribeOwned=db.onSnapshot(ownQuery,snapshot=>{
    if(generation!==accountLoad||state.user?.uid!==user.uid)return;
    serverOwned=snapshot.docs.map(doc=>({id:doc.id,...doc.data(),createdAt:doc.data().createdAt?.toMillis?.()||0})).filter(x=>x.category==='vehicles');
    mergeListings();
   },err=>console.warn('own listings',err));
  }
  marketplaceSearch.refresh();renderRadius();mergeListings();applyTranslations();void hydrateFavorites(generation);
 });
 const collection=db.collection(state.fb.db,'listings');
 let stopLegacySearch,stopIndexMeta,stopIndexRows,inventoryGeneration,watchVersion=0;
 let initialReleaseTimer=setTimeout(()=>applySearchRelease(null,null),12000);
 function startLegacy(){
  if(stopLegacySearch)return;
  const version=watchVersion;
  const query=db.query(collection,db.where('status','==','active'));
  stopLegacySearch=db.onSnapshot(query,{includeMetadataChanges:true},snapshot=>{
   if(version!==watchVersion||!stopLegacySearch)return;
   serverActive=snapshot.docs.map(doc=>({...doc.data(),id:doc.id,createdAt:doc.data().createdAt?.toMillis?.()||0})).filter(x=>x.category==='vehicles'&&x.status==='active'&&x.make&&x.model&&!x.isDemo&&!x.isPreview&&!x.id.startsWith('demo-'));
   if(snapshot.metadata.fromCache){
    confirmedInventory=[];
    if(!serverActive.length){mergeListings();return;}
   } else {
    const confirmedIds=new Set(snapshot.docs.filter(doc=>!doc.metadata.hasPendingWrites).map(doc=>doc.id));
    confirmedInventory=publicInventoryRows(serverActive.filter(car=>confirmedIds.has(car.id)));
   }
   clearTimeout(legacyDeadline);listingLoad='ready';mergeListings();
  },error=>{if(version!==watchVersion||!stopLegacySearch)return;console.error('cars fetch',error);confirmedInventory=[];listingLoad='failed';mergeListings()});
 }
 function stopInventory(){
  watchVersion++;stopIndexRows?.();stopIndexMeta?.();stopLegacySearch?.();
  stopIndexRows=stopIndexMeta=stopLegacySearch=null;confirmedInventory=[];serverActive=[];
 }
 function watchInventory(gen,force=false){
  if(!force&&gen===inventoryGeneration)return;
  stopInventory();inventoryGeneration=gen;
  if(!gen){startLegacy();return;}
  const version=watchVersion;
  const fallback=()=>{if(version!==watchVersion)return;stopIndexRows?.();stopIndexRows=null;confirmedInventory=[];startLegacy();mergeListings();};
  stopIndexMeta=db.onSnapshot(db.doc(state.fb.db,'inventoryIndexes',gen),{includeMetadataChanges:true},meta=>{
   if(version!==watchVersion)return;
   if(meta.metadata.fromCache){confirmedInventory=[];mergeListings();return;}
   if(meta.data()?.ready!==true){fallback();return;}
   if(stopIndexRows)return;
   stopLegacySearch?.();stopLegacySearch=null;serverActive=[];confirmedInventory=[];
   const rows=db.collection(state.fb.db,'inventoryIndexes',gen,'rows');
   stopIndexRows=db.onSnapshot(rows,{includeMetadataChanges:true},snapshot=>{
    if(version!==watchVersion||!stopIndexRows)return;
    confirmedInventory=snapshot.metadata.fromCache?[]:inventoryAggregateRows(snapshot.docs.filter(doc=>!doc.metadata.hasPendingWrites).map(doc=>({...doc.data(),id:doc.id})));
    mergeListings();
   },fallback);
  },fallback);
 }
 legacyRetry=()=>{beginListingLoad();watchInventory(inventoryGeneration??null,true);renderAll();};
 function applySearchRelease(endpoint,gen=null){
  clearTimeout(initialReleaseTimer);
  const changed = listingSearchEndpoint !== (endpoint || null);
  listingSearchEndpoint = endpoint || null;
  if(endpoint){
   if (marketplaceSearch.enabled && changed) marketplaceSearch.refresh({immediate:true,force:true});
   else marketplaceSearch.setEnabled(true);
  } else marketplaceSearch.setEnabled(false);
  watchInventory(endpoint&&typeof gen==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(gen)?gen:null);
 }
 db.onSnapshot(db.doc(state.fb.db,'marketplaceRelease','v1_9'),{includeMetadataChanges:true},snapshot=>{
  if(!snapshot.metadata.fromCache){state.draftPhotoLocalEnabled=snapshot.data()?.draftPhotoLocalEnabled===true;limbaScanEnabled=snapshot.data()?.limbaScanEnabled===true;listingUploadResumeEnabled=snapshot.data()?.listingUploadResumeEnabled===true;listingUploadChunkEnabled=listingUploadResumeEnabled&&snapshot.data()?.listingUploadChunkEnabled===true;state.radarPriceDropsEnabled=snapshot.data()?.radarPriceDropsEnabled===true;state.radarEditingEnabled=snapshot.data()?.radarEditingEnabled===true;state.radarDigestEnabled=snapshot.data()?.radarDigestEnabled===true;{const next=snapshot.data()?.limbaDriveRecommendationsEnabled===true;if(next!==driveEnabled)resetDriveSession();driveEnabled=next;}warrantyEnabled=snapshot.data()?.warrantyEnabled===true;aiEnabled=snapshot.data()?.limbaAiEnabled===true;aiModelEnabled=aiEnabled&&snapshot.data()?.limbaAiModelEnabled===true;aiTextEnabled=aiModelEnabled&&snapshot.data()?.limbaAiTextEnabled===true;smartSpecsEnabled=state.fb.secureFunctions!=null&&snapshot.data()?.smartSpecsEnabled===true;setAdvancedFilters(!$('advancedFilters').classList.contains('hidden'));photoReplacementEnabled=state.fb.secureFunctions!=null&&snapshot.data()?.photoReplacementEnabled===true;photoTransformEnabled=photoReplacementEnabled&&snapshot.data()?.photoTransformEnabled===true;state.dealerMediaEnabled=state.fb.secureFunctions!=null&&snapshot.data()?.dealerMediaEnabled===true;applySearchRelease(state.fb.secureFunctions && (snapshot.data()?.searchEnabled===true ? 'searchListings' : snapshot.data()?.firestoreSearchEnabled===true ? 'searchListingsFirestore' : null),snapshot.data()?.inventoryIndexBuildEnabled===true&&snapshot.data()?.inventoryIndexEnabled===true?snapshot.data()?.inventoryIndexGeneration:null);renderAll();}
 },()=>{state.draftPhotoLocalEnabled=false;limbaScanEnabled=false;listingUploadResumeEnabled=false;listingUploadChunkEnabled=false;state.radarPriceDropsEnabled=false;state.radarEditingEnabled=false;state.radarDigestEnabled=false;driveEnabled=false;resetDriveSession();warrantyEnabled=false;aiEnabled=false;aiModelEnabled=false;aiTextEnabled=false;smartSpecsEnabled=false;setAdvancedFilters(!$('advancedFilters').classList.contains('hidden'));photoReplacementEnabled=false;photoTransformEnabled=false;state.dealerMediaEnabled=false;applySearchRelease(false);renderAll();});
 return true;
 }catch(e){console.error('firebase init',e);state.firebaseReady=false;toast(T('firebaseFailed'));return false}}
function wireMarketplace(){
 $('accountMenu').addEventListener('keydown',navigateAccountMenu);
 $('accountArea').addEventListener('focusout',event=>{
  if(event.relatedTarget&&!$('accountArea').contains(event.relatedTarget))closeAccountMenu();
 });
 $('loginBtn').addEventListener('keydown',navigateAccountMenu);
 $('inboxBtn').addEventListener('click',()=>{closeAccountMenu();marketUI.openInbox()});
 $('navInbox').addEventListener('click',()=>marketUI.openInbox());
 $('navSell').addEventListener('click',()=>openSell());
 $('navChats').addEventListener('click',()=>marketUI.openInbox());
 $('desktopChats').addEventListener('click',()=>marketUI.openInbox());
 $('headerNotifications').addEventListener('click',()=>marketUI.openInbox('notifications'));
 $('navSearch').addEventListener('click',()=>{
  showView('home',{searchTab:true});
  restoreAnchorPending=false;
  requestAnimationFrame(()=>{if(state.view==='home'&&mobileSearchSelected){$('keyword').focus({preventScroll:true});$('searchAnchor').scrollIntoView({block:'start',behavior:'instant'});}});
 });
 for(const id of ['loadMoreSearch','loadMorePerformance']) $(id).addEventListener('click',()=>{
  if(marketplaceSearch.enabled)marketplaceSearch.more();else if(listingLoad==='failed')void retryListingLoad();else {localResultLimit+=LOCAL_RESULT_BATCH;renderAll();}
 });
 $('retryListings').addEventListener('click',retryListingLoad);
 $('headerSell').addEventListener('click',()=>openSell());
 for (const id of ['menuSavedSearches','mobileSavedSearches']) $(id).addEventListener('click',()=>{
  openSettingsCategory('settingsCatCountries','savedSearchesList');
 });
 $('displayCurrency').addEventListener('change',event=>void changeCurrency(event.target.value));
 $('settingsCurrency').addEventListener('change',event=>void changeCurrency(event.target.value));
 $('countryQuick').addEventListener('click',event=>{
  const button=event.target.closest('[data-country-quick]');
  if(!button)return;
  const code=button.dataset.countryQuick;
  state.countries=state.countries.includes(code)?state.countries.filter(value=>value!==code):[...state.countries,code];
  void saveCountries({notify:false});
 });
 for(const id of ['searchCountryToggle','resultCountries']){
  $(id).addEventListener('click',()=>openSearchCountries($(id)));
 }
 $('searchCountryPanel').addEventListener('cancel',event=>{event.preventDefault();closeSearchCountries()});
 $('searchCountryPanel').addEventListener('click',event=>{
  if(event.target===$('searchCountryPanel'))closeSearchCountries();
 });
 $('cancelCountries').addEventListener('click',closeSearchCountries);
 $('applyCountries').addEventListener('click',()=>{
  state.countries=[...$('countryChoices').querySelectorAll('input:checked')].map(input=>input.value);
  closeSearchCountries();
  void saveCountries({notify:false});
 });
 for(const id of ['allCountries','quickAllCountries'])$(id).addEventListener('click',()=>{
  state.countries=[];
  closeSearchCountries();
  void saveCountries({notify:false});
 });
 $('emptyResults').addEventListener('click',event=>{
  const performance=event.target.closest('#emptyPerformance');
  if(!performance&&!event.target.closest('#resetEmpty'))return;
  state.countries=[];
  resetFilters();
  void saveCountries({notify:false});
  if(performance)showView('performance');
 });
 for (const [id, direction] of [['swipeSkip','left'],['swipeInfo','up'],['swipeSimilar','down']]) {
  $(id).addEventListener('click',()=>swipeAction(direction));
 }
 $('swipeTutorial').querySelectorAll('[data-gesture]').forEach(button=>button.addEventListener('click',()=>{
  dismissTutorial();swipeAction(button.dataset.gesture);
 }));
 $('swipeTutorial').addEventListener('keydown',event=>{
  if(event.key!=='Tab')return;
  const controls=[...$('swipeTutorial').querySelectorAll('button')];
  if(event.shiftKey&&document.activeElement===controls[0]){event.preventDefault();controls.at(-1).focus()}
  else if(!event.shiftKey&&document.activeElement===controls.at(-1)){event.preventDefault();controls[0].focus()}
 });
 $('settingsTheme').addEventListener('change',event=>setTheme(event.target.value));
 matchMedia('(prefers-color-scheme: dark)').addEventListener('change',updateThemeColor);
 $('skipToMain').addEventListener('click',event=>{event.preventDefault();$('mainContent').focus();$('mainContent').scrollIntoView({block:'start'});});
 const theme=restore('theme','light');
 setTheme(['light','dark','system'].includes(theme)?theme:'light');
 $('settingsNotifications').addEventListener('click',()=>marketUI.openInbox('notifications'));
 for(const id of ['accountSignIn','settingsAccount','settingsDealerAccount'])$(id).addEventListener('click',openAuth);
 $('profileNotifications').addEventListener('click',()=>marketUI.openInbox('notifications'));
 $('settingsAlerts').addEventListener('click',()=>openSettingsCategory('settingsCatCountries','savedSearchesList'));
 $('settingsPrivacyAccount').addEventListener('click',()=>privacyUI.open());
 $('settingsAdmin').addEventListener('click',()=>{if(state.user?.uid===profileRolesUid&&profileAdminAllowed(profileRoles))privacyUI.open();});
 $('settingsPrivacy').addEventListener('click',()=>$('footerPrivacy').click());
 $('settingsSafety').addEventListener('click',()=>$('footerSafety').click());
 $('settingsCountries').addEventListener('click',()=>{
  openSearchCountries($('settingsCountries'));
 });
 wireRadius();renderRadius();

 $('activeFilters').addEventListener('click',event=>{
  const button=event.target.closest('[data-filter-remove]');
  if(!button)return;
  const key=button.dataset.filterRemove;
  if(key==='radius'){
   state.radius=null;state.radiusName='';renderRadius();searchChanged();
  }else if(key.startsWith('country:')){state.countries=state.countries.filter(code=>code!==key.slice(8));void saveCountries({notify:false});
  }else if($(key)){
   $(key).value='';setFilter(key,'');
  }
  ($('activeFilters').firstElementChild||$('searchForm').querySelector('#keyword')).focus();
 });
 $('savedSearchesList').addEventListener('click',event=>{
  const toggle=event.target.closest('[data-alert]');
  if(toggle)marketUI.toggleAlert(Number(toggle.dataset.alert));
  const orphan=event.target.closest('[data-orphan-alert]');
  if(orphan)marketUI.toggleAlert(Number(orphan.dataset.orphanAlert),true);
  const radar=event.target.closest('[data-radar-price]');
  if(radar)marketUI.toggleRadarPrice(Number(radar.dataset.radarPrice));
  const orphanRadar=event.target.closest('[data-orphan-radar-price]');
  if(orphanRadar)marketUI.toggleRadarPrice(Number(orphanRadar.dataset.orphanRadarPrice),true);
  const edit=event.target.closest('[data-radar-edit],[data-orphan-radar-edit]');
  if(edit)marketUI.openRadarEdit(Number(edit.dataset.radarEdit??edit.dataset.orphanRadarEdit),edit.hasAttribute('data-orphan-radar-edit'));
  const pause=event.target.closest('[data-radar-pause],[data-orphan-radar-pause]');
  if(pause)marketUI.toggleRadarPause(Number(pause.dataset.radarPause??pause.dataset.orphanRadarPause),pause.hasAttribute('data-orphan-radar-pause'));
 });
 $('savedSearchesList').addEventListener('change',event=>{
  const select=event.target.closest('[data-radar-interval],[data-orphan-radar-interval]');
  if(select)marketUI.setRadarInterval(Number(select.dataset.radarInterval??select.dataset.orphanRadarInterval),Number(select.value),select.hasAttribute('data-orphan-radar-interval'));
 });
}
function setAdvancedFilters(expanded){
 $('advancedFilters').classList.toggle('hidden',!expanded);
 $('smartSpecsFilters').classList.toggle('hidden',!expanded||!smartSpecsEnabled);
 $('filterChevron').classList.toggle('rotated',expanded);
 for(const id of ['advancedToggle','resultFilter'])$(id).setAttribute('aria-expanded',String(expanded));
}
function handleDeepLink(){
 const hash=new URLSearchParams(location.hash.slice(1));
 const listing=hash.get('ad'), dealer=hash.get('dealer');
 if(!listing&&!dealer)return;
 const original=location.hash;
 void connectFirebase().then(ready=>{
  if(location.hash!==original||(!ready&&!offlinePreview))return;
  history.replaceState({lumaView:'home'},'',location.pathname+location.search);
  if(listing)void openListing(listing,{fresh:!offlinePreview});
  else void dealerUI.openPublic(dealer);
 });
}
function syncKeyboardNavigation(){
 const viewport=window.visualViewport, target=document.activeElement;
 const editing=target?.matches('input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=file]),textarea,[contenteditable="true"]');
 const keyboard=Boolean(viewport&&editing&&matchMedia('(max-width:760px)').matches&&viewport.scale<1.1&&innerHeight-viewport.height>100);
 document.documentElement.classList.toggle('nav-keyboard-open',keyboard);
}
function dashboardPersonal(){
 return Boolean(state.user&&!state.user.isPreview&&restore('user:'+state.user.uid+':homePersonal',false));
}
function renderDashboard(){
 const target=$('dashboardModules');if(!target||dashboardAccountSwitching)return;
 const realAccount=Boolean(state.user&&!state.user.isPreview);
 const personal=dashboardPersonal();
 const profile=$('dashboardProfile');
 $('dashboardName').textContent=personal?String(state.user.displayName||'').trim().slice(0,70):'';
 profile.classList.toggle('hidden',!realAccount);
 $('homePersonalizationRow').classList.toggle('hidden',!realAccount);$('settingsDrive').classList.toggle('hidden',!realAccount||!driveEnabled);
 $('homePersonalization').checked=personal;
 const pool=marketplaceSearch.enabled?marketplaceSearch.items:serverActive;
 const info=marketUI.homeData();
 const data=dashboardListings(pool,{personal,recent:dashboardRecent,searches:state.searches,favorites:state.favorites,notices:info.notices});
 const section=(title,cars)=>cars.length?'<section class="dashboard-section"><h2>'+h(title)+'</h2><div class="dashboard-car-grid">'+cars.map(car=>carCard(car)).join('')+'</div></section>':'';
 const actions=personal?'<section class="dashboard-section dashboard-actions"><button type="button" class="outline-btn" id="dashboardNotices">'+icon('notifications')+' '+h(L('notifications'))+(info.unreadNotifications?' · '+number(info.unreadNotifications):'')+'</button><button type="button" class="outline-btn" id="dashboardChats">'+icon('messages')+' '+h(L('messages'))+(info.unreadChats?' · '+number(info.unreadChats):'')+'</button><button type="button" class="outline-btn" id="dashboardRadar">'+icon('radar')+' '+h(L('homeRadar'))+'</button></section>' :'';
 const saved=personal&&state.searches.length?'<section class="dashboard-section"><h2>'+h(T('savedSearches'))+'</h2><div class="dashboard-actions">'+state.searches.slice(0,5).map((s,i)=>'<button type="button" class="outline-btn" data-apply="'+i+'">'+h(s.name||T('yourSavedSearch'))+'</button>').join('')+'</div></section>':'';
 const categories=data.categories.length?'<section class="dashboard-section dashboard-actions">'+data.categories.map(v=>'<button type="button" class="outline-btn" data-home-category="'+h(v)+'">'+h(T(v))+'</button>').join('')+'</section>':'';
 const unavailable=!data.newest.length?'<div class="empty-panel"><p>'+h((marketplaceSearch.enabled?marketplaceSearch.pending:listingLoad==='loading')?L('loading'):(marketplaceSearch.enabled?marketplaceSearch.failed:listingLoad==='failed')?L('searchLoadError'):T('emptyCars'))+'</p><button type="button" class="outline-btn" id="dashboardBrowse">'+icon('search')+' '+h(L('searchNav'))+'</button></div>':'';
 const rec=driveEnabled&&realAccount?rankDrive(pool).filter(x=>x.reasons.length&&!x.seen).slice(0,6):[];
 const recommendations=rec.length?'<section class="dashboard-section"><h2>'+h(L('driveSettings'))+'</h2><p>'+h(L('driveSample'))+'</p><div class="dashboard-car-grid">'+rec.map(x=>'<div>'+carCard(x.car)+'<p class="helper">'+h(x.reasons.map(L).join(' · '))+'</p></div>').join('')+'</div></section>':'';
 const markup=recommendations+(realAccount&&aiEnabled&&state.user.emailVerified?'<button type="button" class="outline-btn" id="dashboardAi">'+icon('ai_assistant')+' Limba AI · '+h(L('aiTitle'))+'</button>':'')+actions+saved+categories+section(L('homeRecent'),data.recent)+section(L('homeMatches'),data.matches)+section(L('priceDrop'),data.drops)+(data.newest.length?'<p class="muted-copy">'+h(L('homeAvailable'))+'</p>':'')+section(L('homeNew'),data.newest)+unavailable;
 if(markup!==dashboardMarkup){target.innerHTML=markup;dashboardMarkup=markup;}
 $('dashboardBorderless').classList.toggle('hidden',!data.newest.length);
}
function wire(){
 let cardPointer=null, suppressGalleryClick=null;
 document.addEventListener('pointerdown',e=>{
  const gallery=e.target.closest('.card-gallery');if(!gallery||e.target.closest('button')||!e.isPrimary)return;
  cardPointer={gallery,x:e.clientX,y:e.clientY,id:e.pointerId};
 });
 document.addEventListener('pointerup',e=>{
  if(cardPointer?.id!==e.pointerId)return;
  const {gallery,x,y}=cardPointer;cardPointer=null;
  const dx=e.clientX-x,dy=e.clientY-y;
  if(gallery.isConnected&&Math.abs(dx)>=40&&Math.abs(dx)>Math.abs(dy)*1.3){stepCardPhoto(gallery,dx<0?1:-1);suppressGalleryClick=gallery;}
 });
 document.addEventListener('pointercancel',()=>{cardPointer=null;});
 document.addEventListener('pointerdown',()=>{suppressGalleryClick=null;},true);
 $('dashboardSearch').addEventListener('submit',e=>{e.preventDefault();$('keyword').value=$('dashboardKeyword').value.trim();setFilter('keyword',$('keyword').value);rememberSmartSearch();showView('home',{searchTab:true});restoreAnchorPending=false;$('searchAnchor').scrollIntoView({block:'start',behavior:'instant'});});
 $('homePersonalization').addEventListener('change',e=>{if(!state.user||state.user.isPreview)return;persistAccount('homePersonal',e.target.checked);if(!e.target.checked)dashboardRecent=[];renderDashboard();});
 // Dashboard branded icons are static HTML assets; do not insert duplicate icons.
 $('dashboardBorderless').addEventListener('click',()=>{
  const cars=dashboardListings(marketplaceSearch.enabled?marketplaceSearch.items:serverActive).newest;
  if(!cars.length)return;
  modal('<h2 id="modalTitle" data-glyph="borderless">Limba Borderless</h2><div class="market-list">'+cars.map(car=>'<button type="button" class="outline-btn" data-border-car="'+h(car.id)+'">'+h(car.title)+' · '+h(displayPrice(car.price))+'</button>').join('')+'</div>');
  $('modal').querySelectorAll('[data-border-car]').forEach(button=>button.addEventListener('click',async()=>{
   try{
    const car=await fetchListing(button.dataset.borderCar,{fresh:true});
    if(!button.isConnected)return;
    if(car?.status!=='active'||isDemo(car))throw Error('unavailable');
    modal('<h2 id="modalTitle" data-glyph="borderless">Limba Borderless</h2><p>'+h(car.title)+' · '+h(displayPrice(car.price))+'</p>'+luxUI.borderless(car));
    $('borderlessForm').closest('details').open=true;luxUI.attachBorderless(car);
   }catch{if(button.isConnected)toast(L('listingUnavailable'));}
  }));
 });
 $('dashboardShowroom').addEventListener('click',()=>{showView('home');restoreAnchorPending=false;requestAnimationFrame(()=>{const spot=$('showroomSpotlight');if(!spot.classList.contains('hidden'))spot.scrollIntoView({block:'start',behavior:'instant'});});});
 $('dashboardModules').addEventListener('click',e=>{
  if(e.target.closest('#dashboardBrowse'))showView('home',{searchTab:true});
  else if(e.target.closest('#dashboardNotices'))marketUI.openInbox('notifications');
  else if(e.target.closest('#dashboardChats'))marketUI.openInbox();
  else if(e.target.closest('#dashboardRadar')){openSettingsCategory('settingsCatCountries','savedSearchesList');}
  else {const category=e.target.closest('[data-home-category]');if(category){$('body').value=category.dataset.homeCategory;setFilter('body',category.dataset.homeCategory);showView('home',{searchTab:true});}}
 });
 window.visualViewport?.addEventListener('resize',syncKeyboardNavigation);
 window.addEventListener('resize',syncKeyboardNavigation);
 document.addEventListener('focusin',syncKeyboardNavigation);
 document.addEventListener('focusout',()=>requestAnimationFrame(syncKeyboardNavigation));
 document.querySelectorAll('[data-experience-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.experienceIcon);});
 document.querySelectorAll('[data-seller-segment]').forEach(button=>button.addEventListener('click',()=>{
  $('sellerType').value=button.dataset.sellerSegment;
  setFilter('sellerType',button.dataset.sellerSegment);
 }));
wireMarketplace();catalogChooser=setupCatalogChooser();const language=$('language');language.innerHTML=LANGS.map(([c,label])=>`<option value="${h(c)}">${h(label)}</option>`).join('');language.value=state.locale;language.addEventListener('change',e=>{state.locale=e.target.value;persist('language',state.locale);$('settingsLanguage').value=state.locale;applyTranslations()});document.querySelectorAll('[data-view]').forEach(el=>el.addEventListener('click',()=>showView(el.dataset.view)));$('brandBtn').addEventListener('click',()=>showView('dashboard'));$('loginBtn').addEventListener('click',toggleAccountMenu);$('accountOpenBtn').addEventListener('click',()=>{closeAccountMenu();openAuth()});$('accountPreferencesBtn').addEventListener('click',()=>showView('settings'));document.addEventListener('click',e=>{if(!e.target.closest('#accountArea'))closeAccountMenu()});$('settingsLanguage').innerHTML=LANGS.map(([c,l])=>`<option value="${h(c)}">${h(l)}</option>`).join('');$('settingsLanguage').value=state.locale;$('settingsLanguage').addEventListener('change',e=>{state.locale=e.target.value;$('language').value=state.locale;persist('language',state.locale);applyTranslations()});$('clearSearchHistory').addEventListener('click',()=>{persist(searchHistoryKey(),[]);refreshSmartSuggestions(filtered());});$('saveSearchBtn').addEventListener('click',saveSearch);$('searchForm').addEventListener('submit',e=>{e.preventDefault();if(!showFilterValidation())return;rememberSmartSearch();marketplaceSearch.refresh({immediate:true});renderAll();$('resultsSection').scrollIntoView({behavior:reducedMotion()?'instant':'smooth'})});$('advancedToggle').addEventListener('click',()=>setAdvancedFilters($('advancedFilters').classList.contains('hidden')));$('resultFilter').addEventListener('click',()=>{
 setAdvancedFilters(true);
 $('advancedToggle').focus({preventScroll:true});
 $('advancedToggle').scrollIntoView({behavior:reducedMotion()?'instant':'smooth',block:'center'});
});$('clearAll').addEventListener('click',resetFilters);$('sort').addEventListener('change',e=>{state.sort=e.target.value;searchChanged()});Object.keys(state.filters).forEach(id=>$(id)?.addEventListener(['keyword','priceTo','priceFrom','mileageFrom','mileageTo','powerFrom','powerTo','engineTerm','capacityFrom','capacityTo','make','model',...smartSpecFilterKeys].includes(id)?'input':'change',e=>setFilter(id,e.target.value)));
 document.addEventListener('click',e=>{if(e.target.closest('#dashboardAi'))return openLimbaAi();if(e.target.closest('[data-limba-ai]'))return openLimbaAi(e.target.closest('[data-limba-ai]').dataset.limbaAi);const step=e.target.closest('[data-card-step]');if(step){e.preventDefault();return stepCardPhoto(step.closest('.card-gallery'),Number(step.dataset.cardStep));}const gallery=e.target.closest('.card-gallery');if(gallery&&gallery===suppressGalleryClick){suppressGalleryClick=null;e.preventDefault();return;}const dealer=e.target.closest('[data-card-dealer]');if(dealer){e.preventDefault();return void verifyCardDealer(dealer);}const comparison=e.target.closest('[data-card-compare]');if(comparison){e.preventDefault();return void quickCompare(comparison.dataset.cardCompare,()=>comparison.id!=='detailCompare'||comparison.isConnected,comparison.id==='detailCompare'?comparison.dataset.cardCompare:null);}const unavailable=e.target.closest('[data-remove-unavailable]');if(unavailable){e.preventDefault();const id=unavailable.dataset.removeUnavailable,uid=state.user?.uid;if(!uid||!state.fb||!state.favorites.includes(id)||state.user.isPreview)return;unavailable.disabled=true;const m=state.fb.modules;void m.deleteDoc(m.doc(state.fb.db,'users',uid,'favorites',id)).catch(()=>{if(state.user?.uid===uid&&unavailable.isConnected){unavailable.disabled=false;toast(L('featureUnavailable'));}});return;}const heart=e.target.closest('[data-like]');if(heart){e.preventDefault();e.stopPropagation();return toggleFavorite(heart.dataset.like)}const card=e.target.closest('[data-open]');if(card)return openListing(card.dataset.open,{guard:()=>card.isConnected});const edit=e.target.closest('[data-edit]');if(edit)return openSell(edit.dataset.edit);const replacement=e.target.closest('[data-replace-photo]');if(replacement)return void openPhotoReplacement(replacement.dataset.replacePhoto);const reorder=e.target.closest('[data-reorder]');if(reorder)return void openPhotoOrder(reorder.dataset.reorder);
 const status=e.target.closest('[data-status-id]');if(status)return updateListingStatus(status.dataset.statusId,status.dataset.status);
 const del=e.target.closest('[data-delete]');if(del)return removeListing(del.dataset.delete);const apply=e.target.closest('[data-apply]');if(apply){const item=state.searches[Number(apply.dataset.apply)];if(item){const restored=normalizeStoredSearch(item);state.filters=restored.filters;state.sort=restored.sort;state.countries=Array.isArray(item.countries)?item.countries.filter(code=>COUNTRIES.some(([valid])=>valid===code)):[];state.radius=restored.radius;state.radiusName='';void saveCountries({notify:false});renderInputs();renderRadius();searchChanged();showView('home');restoreAnchorPending=false;$('resultsSection').scrollIntoView({behavior:reducedMotion()?'instant':'smooth'})}return}const drop=e.target.closest('[data-drop]');if(drop){drop.disabled=true;void dropSearch(Number(drop.dataset.drop))}});
 document.addEventListener('keydown',e=>{const card=e.target.closest?.('[data-open]');if(card&&(e.key==='Enter'||e.key===' ')&&!e.target.closest('button,a,input,select,textarea')){e.preventDefault();void openListing(card.dataset.open,{guard:()=>card.isConnected})}});
 $('driveSettingsButton').onclick=driveSettings;$('driveUndoButton').onclick=undoDrive;$('settingsDrive').onclick=driveSettings;
 $('swipeHome').addEventListener('click',()=>showView('home'));$('swipeFavorite').addEventListener('click',()=>{const arr=driveCandidates();if(arr.length)toggleFavorite(arr[state.swipeIndex].id)});$('swipeHelp').addEventListener('click',showTutorial);$('swipeDone').addEventListener('click',dismissTutorial);$('swipeTutorialBack').addEventListener('click',hideTutorial);
 let pointer=null;const swipe=$('swipeCard');swipe.addEventListener('pointerdown',e=>{if(!$('swipeTutorial').classList.contains('hidden'))return;e.preventDefault();pointer={x:e.clientX,y:e.clientY};swipe.setPointerCapture(e.pointerId)});swipe.addEventListener('pointerup',e=>{if(!pointer)return;e.preventDefault();const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;pointer=null;if(Math.max(Math.abs(dx),Math.abs(dy))<48)return;swipeAction(Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'up':'down')});
 swipe.addEventListener('pointercancel',()=>{pointer=null});
 swipe.addEventListener('lostpointercapture',()=>{pointer=null});
 swipe.addEventListener('click',e=>{if(e.detail===0&&state.view==='swipe'&&$('swipeTutorial').classList.contains('hidden')){const arr=driveCandidates();if(arr.length)void openListing(arr[state.swipeIndex].id)}});document.addEventListener('keydown',e=>{if(state.view==='swipe'&&$('modal').classList.contains('hidden')&&$('swipeTutorial').classList.contains('hidden')){const move={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'}[e.key];if(move&&!e.target.closest?.('button,a,input,select,textarea,[contenteditable=true]')&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();swipeAction(move)}}if(e.key==='Escape'&&!e.defaultPrevented&&!$('searchCountryPanel').open){if(!$('accountMenu').classList.contains('hidden'))closeAccountMenu();else if(!$('modal').classList.contains('hidden'))closeModal();else if(state.view==='swipe'&&!$('swipeTutorial').classList.contains('hidden'))hideTutorial();else if(state.view==='swipe')showView('home')}});$('modalClose').addEventListener('click',closeModal);$('modal').addEventListener('click',e=>{if(e.target.dataset.close==='true')closeModal()});$('footerSafety').addEventListener('click',()=>modal(`<h2 id="modalTitle">${icon('trust')} ${h(T('safeTrading'))}</h2><p>${h(T('safeCarAdvice'))}</p>`));$('footerPrivacy').addEventListener('click',()=>modal(`<h2 id="modalTitle">${icon('lock')} ${h(T('privacy'))}</h2><p>${h(T('privacyDemo'))}</p>`));
 history.scrollRestoration='manual';
 if(!location.hash)history.replaceState({lumaView:offlinePreview?'home':'dashboard'},'',location.pathname+location.search);
 window.addEventListener('popstate',event=>{
  closeAccountMenu();
  const closingDetail=!$('modal').classList.contains('hidden')&&Boolean(searchAnchor);
  if(!$('modal').classList.contains('hidden'))closeModal({fromHistory:true});
  if(event.state?.lumaDetail){
   showView(event.state.lumaView||'home',{fromHistory:true,searchTab:event.state.lumaSearchTab===true});
   void openListing(event.state.lumaDetail,{fromHistory:true,guard:()=>history.state?.lumaDetail===event.state.lumaDetail});
   return;
  }
  restoreAnchorPending=closingDetail||restoreAnchorPending;
  showView(event.state?.lumaView||'home',{fromHistory:true,searchTab:event.state?.lumaSearchTab===true});
  if(location.hash)handleDeepLink();
 });
 $('modal').addEventListener('keydown',event=>{
  if(event.key!=='Tab')return;
  const controls=[...$('modal').querySelectorAll('a[href],button,input,select,textarea,[tabindex="0"]')]
   .filter(element=>!element.disabled&&element.tabIndex>=0&&!element.closest('[inert],[hidden]')&&element.getClientRects().length);
  const first=controls[0],last=controls.at(-1);
  if(!controls.includes(document.activeElement)){event.preventDefault();(event.shiftKey?last:first)?.focus();return;}
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
 });
 applyTranslations();
 showView(offlinePreview?'home':'dashboard',{fromHistory:true});
 handleDeepLink();
}
wire();
const storedCurrency = restore('displayCurrency', 'EUR');
$('displayCurrency').value = displayCurrencies.includes(storedCurrency) ? storedCurrency : 'EUR';
if ($('displayCurrency').value !== 'EUR') void changeCurrency($('displayCurrency').value);
if (!offlinePreview) void retryListingLoad();
