import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {restoreClientValue,persistClientValue,blankFilters,normalizeStoredSearch,validRadius,SEARCH_FILTER_LENGTHS,dashboardListings,cardPhotoUrls,cardEvidence,detailKnownNumber,detailPhotoEntries,detailCapabilities,profileOverview,profileAdminAllowed} from '../limba-client-state.js';
const store = new Map();
const storage = {getItem:key=>store.get(key)??null,setItem:(key,val)=>store.set(key,val)};
const set = (key,value)=>store.set(`luma_auto_${key}`,JSON.stringify(value));
assert.deepEqual(restoreClientValue(storage,'favorites',[]),[]);
store.set('luma_favorites','["legacy"]');
assert.deepEqual(restoreClientValue(storage,'favorites',[]),['legacy']);
set('favorites',{}); assert.deepEqual(restoreClientValue(storage,'favorites',[]),[]);
set('user:alice:favorites',['a',null,42,'']); assert.deepEqual(restoreClientValue(storage,'user:alice:favorites',[]),['a']);
set('user:alice:searches',[null,4,[],{name:'car'}]); assert.deepEqual(restoreClientValue(storage,'user:alice:searches',[]),[{name:'car',filters:blankFilters,countries:[]}]);
set('searches',[{name:'saved',countries:{bad:true},radius:{placeId:'bad',km:50}}]);
assert.deepEqual(restoreClientValue(storage,'searches',[]),[{name:'saved',filters:blankFilters,countries:[]}]);
set('currentSearch',[]); assert.deepEqual(restoreClientValue(storage,'currentSearch',{}),{});
set('language',false); assert.equal(restoreClientValue(storage,'language','de'),'de');
store.set('luma_auto_previewCars','{bad'); assert.deepEqual(restoreClientValue(storage,'previewCars',[]),[]);
assert.equal(restoreClientValue({getItem(){throw Error('disabled')}},'language','de'),'de');
assert.equal(persistClientValue({setItem(){throw Error('quota')}},'language','en'),false);
assert.equal(persistClientValue(storage,'language','en'),true);
assert.equal(restoreClientValue(storage,'language','de'),'en');
assert.deepEqual(normalizeStoredSearch(null),{filters:blankFilters,sort:'latest',radius:null,radiusName:''});
const valid=normalizeStoredSearch({filters:{make:' VW ',model:12,keyword:'x'.repeat(150),unknown:'invalid'},sort:'priceHigh',radius:{placeId:'gn-123',km:50,extra:true},radiusName:'Zagreb'});
assert.equal(valid.filters.make,'VW'); assert.equal(valid.filters.model,''); assert.equal(valid.filters.keyword.length,120);
assert.equal(Object.hasOwn(valid.filters,'unknown'),false); assert.equal(valid.sort,'priceHigh');
assert.deepEqual(valid.radius,{placeId:'gn-123',km:50}); assert.equal(valid.radiusName,'Zagreb');
for(const radius of [null,{placeId:'gn-123',km:99},{placeId:'bad',km:50},{placeId:'gn-12345678901',km:50},{placeId:'gn-123',km:'50'}])assert.equal(validRadius(radius),false);
// The mobile and backend filter limits must agree without loading Firebase dependencies.
const kotlin=readFileSync(new URL('../android/app/src/main/java/ch/luma/auto/LimbaClientState.kt',import.meta.url),'utf8');
const backend=readFileSync(new URL('../functions/search.js',import.meta.url),'utf8');
const androidLengths=Object.fromEntries([...kotlin.match(/searchFilterLengths = mapOf\(([\s\S]*?)\n\)/)[1].matchAll(/"(\w+)" to (\d+)/g)].map(([,k,v])=>[k,Number(v)]));
const backendLengths=Object.fromEntries([...backend.match(/const FILTER_LENGTHS = \{([\s\S]*?)\};/)[1].matchAll(/(\w+): (\d+)/g)].map(([,k,v])=>[k,Number(v)]));
assert.deepEqual(androidLengths,SEARCH_FILTER_LENGTHS); assert.deepEqual(backendLengths,SEARCH_FILTER_LENGTHS);
console.log('PASS client persistence, search normalization, and web/Android/backend filter contract (23 fields)');

// Home derivation uses only real-shaped active records and explicit local personalization.
const vehicle=(id,extra={})=>({id,status:'active',category:'vehicles',price:10000,createdAt:123,make:'VW',body:'hatchback',fuel:'petrol',country:'HR',...extra});
const homePool=[vehicle('a'),vehicle('b',{createdAt:456,make:'BMW'}),vehicle('demo-one'),vehicle('preview',{isPreview:true}),vehicle('inactive',{status:'paused'}),vehicle('bad',{price:0}),vehicle('private',{category:'other'})];
const opts={recent:['a','a','demo-one','missing'],searches:[{filters:{make:'VW',body:'hatchback'},countries:['HR']}],favorites:['a','b'],notices:[{kind:'priceDrop',listingId:'a',price:10000,previousPrice:11000},{kind:'priceDrop',listingId:'b',price:9000,previousPrice:12000}]};
const guest=dashboardListings(homePool,opts);
assert.deepEqual(guest.newest.map(c=>c.id),['b','a']);
for(const k of ['recent','matches','drops','categories'])assert.deepEqual(guest[k],[]);
const personal=dashboardListings(homePool,{...opts,personal:true});
assert.deepEqual(personal.recent.map(c=>c.id),['a']);
assert.deepEqual(personal.matches.map(c=>c.id),['a']);
assert.deepEqual(personal.drops.map(c=>c.id),['a']);
assert.deepEqual(personal.categories,['hatchback']);
assert.deepEqual(dashboardListings(homePool,{personal:true,searches:[{filters:{},countries:[]}]}).matches,[]);
assert.deepEqual(dashboardListings([], {personal:true,recent:['a']}).recent,[]);
console.log('PASS home real-data eligibility, guest/opt-out, history, saved-search signals and price-drop evidence');

// Vehicle Card 2.0: only validated distinct media and trustworthy evidence.
const mediaValidator=value=>typeof value==='string'&&value.startsWith('https://')?value:'';
assert.deepEqual(cardPhotoUrls({images:['https://x.test/a','javascript:bad','https://x.test/a','https://x.test/b']},mediaValidator),['https://x.test/a','https://x.test/b']);
assert.deepEqual(cardPhotoUrls({images:{bad:true},image:'https://x.test/cover'},mediaValidator),['https://x.test/cover']);
assert.deepEqual(cardPhotoUrls({image:'javascript:bad'},mediaValidator),[]);
assert.equal(cardPhotoUrls({images:Array.from({length:9},(_,i)=>'https://x.test/'+i)},mediaValidator).length,6);
const now=1700000000000,card={id:'live',status:'active',createdAt:now-86400000,price:10000};
const notice={kind:'priceDrop',listingId:'live',price:10000,previousPrice:12000};
assert.deepEqual(cardEvidence(card,[notice],now),{recent:true,drop:12000});
assert.deepEqual(cardEvidence({...card,createdAt:now+1},[{...notice,price:9999}],now),{recent:false,drop:null});
assert.deepEqual(cardEvidence({...card,createdAt:now-8*86400000},[{...notice,previousPrice:9999}],now),{recent:false,drop:null});
for(const invalid of [{...card,id:'demo-x'},{...card,isPreview:true},{...card,status:'sold'}])assert.deepEqual(cardEvidence(invalid,[notice],now),{recent:false,drop:null});
assert.equal(cardEvidence(card,[{...notice,previousPrice:'12000'}],now).drop,null);
assert.equal(cardEvidence(card,[{...notice,listingId:'other'}],now).drop,null);
console.log('PASS vehicle card media validation, photo cap, new-listing timestamp and price evidence');

// Detail view must not infer missing information or publish unsupported actions.
for (const invalid of [undefined,null,'0',NaN,Infinity,-1]) assert.equal(detailKnownNumber(invalid),null);
assert.equal(detailKnownNumber(0),0);
assert.equal(detailKnownNumber(0,1),null);
assert.equal(detailKnownNumber(100,0,100),100);
assert.deepEqual(detailPhotoEntries({images:['bad','https://x.test/a','https://x.test/a','https://x.test/b']},mediaValidator),[{slot:1,src:'https://x.test/a'},{slot:3,src:'https://x.test/b'}]);
assert.deepEqual(detailPhotoEntries({image:'https://x.test/a'},mediaValidator),[{slot:0,src:'https://x.test/a'}]);
assert.deepEqual(detailPhotoEntries({},mediaValidator),[]);
const liveDetail={id:'live',uid:'seller',status:'active',sellerType:'dealer'};
assert.deepEqual(detailCapabilities(liveDetail,'viewer'),{message:true,compare:true,share:true,report:true,dealer:true});
assert.equal(detailCapabilities(liveDetail,'seller').message,false);
assert.equal(detailCapabilities(liveDetail,'seller').report,false);
assert.equal(detailCapabilities({...liveDetail,status:'sold'},'viewer').compare,false);
assert.equal(detailCapabilities({...liveDetail,isPreview:true},'viewer').message,false);
assert.equal(detailCapabilities({...liveDetail,isDemo:true},null).share,false);
console.log('PASS detail data eligibility, photo slot preservation and action gates');

// Account summary cannot attribute another user's listings or preview verification to the viewer.
const profileCars=[{id:'own',uid:'a',category:'vehicles'},{id:'own',uid:'a',category:'vehicles'},{id:'foreign',uid:'b',category:'vehicles'},{id:'preview',uid:'a',category:'vehicles',isPreview:true}];
const profile=profileOverview({uid:'a',displayName:' Actual Name ',email:'a@example.test',emailVerified:true},profileCars,['one','one','two'],[{}],{unreadChats:2,unreadNotifications:3});
assert.deepEqual(profile,{name:'Actual Name',email:'a@example.test',verified:true,own:1,favorites:2,searches:1,chats:2,notifications:3});
assert.equal(profileOverview(null,profileCars,['one'],[{}],{unreadChats:2}).own,null);
assert.equal(profileOverview({uid:'b',email:'b@example.test'},profileCars).own,1);
assert.equal(profileOverview({uid:'a',isPreview:true,emailVerified:true},profileCars).verified,null);
assert.equal(profileOverview({uid:'a',isPreview:true},profileCars).own,1);
assert.equal(profileAdminAllowed({moderator:'true',dealerAdmin:1}),false);
assert.equal(profileAdminAllowed({privacyAdmin:true}),true);
assert.equal(profileAdminAllowed(null),false);
console.log('PASS profile identity, account-scoped counters and server role eligibility');

// Ten-stage mapping, strict numeric checks, photo-session resume and commit recognition.
const {listingFieldStep,wizardInteger,wizardResumeStep,draftAlreadyPublished}=await import('../limba-drafts.js');
assert.deepEqual(['body','make','power','description','serviceHistory','images','price','city'].map(listingFieldStep),[0,1,2,3,4,5,6,7]);
for(const invalid of ['', '1.5','1e3','-1','Infinity'])assert.equal(wizardInteger(invalid,0,1500000),false);
assert.equal(wizardInteger('0',0,1500000),true);assert.equal(wizardInteger('2001',1,2000),false);
assert.equal(wizardResumeStep(9),5);assert.equal(wizardResumeStep(-1),0);assert.equal(wizardResumeStep('5'),0);
assert.equal(draftAlreadyPublished({draftId:'same',state:'published',listingId:'listing'},'same'),true);
assert.equal(draftAlreadyPublished({draftId:'other',state:'published',listingId:'listing'},'same'),false);
console.log('PASS ten-step listing mapping, numeric validation and published-draft guard');

import {activeFilterCount,searchCountState,validFilterRanges} from '../limba-client-state.js';
assert.equal(activeFilterCount({make:'VW',model:' ',priceTo:'0'},['AL','AL','HR'],{placeId:'gn-1',km:50}),5);
assert.equal(activeFilterCount(blankFilters,[],null),0);
for(const key of ['pending','failed','hasMore','limited'])assert.equal(searchCountState({[key]:true}),'loaded');
assert.equal(searchCountState({}),'complete');
assert(validFilterRanges({priceFrom:'1000',priceTo:'2000',mileageFrom:'0'}));
for(const filters of [{priceFrom:'2000',priceTo:'1000'},{yearFrom:'1949'},{powerTo:'2001'},{mileageTo:'1e3'},{capacityTo:'-1'}])assert(!validFilterRanges(filters));
console.log('PASS filter count, truthful partial totals and invalid ranges');

const {normalizeDrivePrefs,driveRecord,driveRank,driveDeck,driveSimilarity}=await import('../limba-client-state.js');
{
const now=1700000000000;
const car=(id,make,body='suv',fuel='diesel')=>({id,make,body,fuel,category:'vehicles',status:'active'});
const pool=[car('a','BMW'),car('b','Audi'),car('c','BMW'),car('d','Ford','wagon'),{...car('x','BMW'),status:'sold'},car('demo-x','BMW')];
assert.deepEqual(driveRank(pool,{favorites:['c'],searches:[{filters:{make:'Audi'}}]}).map(x=>x.car.id),['a','b','c','d']);
const p={favorites:true,searches:true,swipes:true,history:[{id:'a',kind:'skip',at:now},{id:'b',kind:'interest',at:now}]};
const ranked=driveRank(pool,{prefs:p,favorites:['c'],searches:[{filters:{make:'Audi'}}],now});
assert.equal(ranked.find(x=>x.car.id==='b').reasons.includes('driveReasonSearch'),true);
assert.equal(ranked.find(x=>x.car.id==='a').seen,true);
assert.equal(ranked.find(x=>x.car.id==='c').reasons.includes('driveReasonFavorite'),true);
assert.equal(driveSimilarity(pool[0],pool[2]),6);
assert.deepEqual(driveDeck(['b','a','missing'],['a','b','c']),['b','a','c']);
assert.deepEqual(driveDeck([],['a','a','b']),['a','b']);
assert.deepEqual(driveDeck(['a','b'],['b','c']),['b','c']);
assert.equal(normalizeDrivePrefs({swipes:false,history:p.history},now).history.length,0);
assert.equal(normalizeDrivePrefs({swipes:true,history:[{id:'a',kind:'view',at:now-31*86400000}]},now).history.length,0);
assert.equal(driveRecord(p,pool[1],'view',now).history.find(x=>x.id==='b').kind,'interest');
assert.equal(driveRecord(p,pool[3],'skip',now).history[0].id,'d');
const models=[{...pool[0],model:'X3',country:'CH'},{...pool[2],model:'X5',country:'CH'},{...pool[1],model:'X3',country:'DE'},{...pool[0],model:'X5'}];
const byModel=driveRank(models,{prefs:{searches:true},searches:[{filters:{make:'BMW',model:'X3'},countries:['CH']}],now});
assert.deepEqual(byModel.filter(x=>x.reasons.includes('driveReasonSearch')).map(x=>x.car.id),['a']);
assert.equal(byModel.find(x=>x.car.id==='a').car.model,'X3');
assert.deepEqual(driveRank(models,{prefs:{searches:true},searches:[{filters:{model:'X5'}}],now}).filter(x=>x.reasons.includes('driveReasonSearch')).map(x=>x.car.id),['c']);
assert.equal(driveRank(pool,{prefs:{searches:true},searches:[{filters:{model:'X3'}}],now}).some(x=>x.reasons.includes('driveReasonSearch')),false);
console.log('PASS Drive opt-in, eligibility, model preference, reason attribution, expiry, deck and signals');

}

// Firestore snapshot cursors retain the document identity when timestamps are tied.
{
 const {notificationPage}=await import('../limba-market-ui.js');
 const docs=Array.from({length:101},(_,i)=>({id:'doc-'+i,data:()=>({id:'untrusted',createdAt:123,read:false})}));
 const first=notificationPage(docs);
 assert.equal(first.rows.length,100);assert.equal(first.rows[0].id,'doc-0');assert.equal(first.cursor,docs[99]);
 assert.equal(new Set(first.rows.map(x=>x.id)).size,100);
 const last=notificationPage(docs.slice(100));assert.deepEqual(last.rows.map(x=>x.id),['doc-100']);assert.equal(last.cursor,null);
 assert.equal(notificationPage(docs.slice(0,100)).cursor,null);assert.deepEqual(notificationPage([]),{rows:[],cursor:null});
 console.log('PASS notification page boundary, authoritative document ID and tied timestamp cursor');
}
