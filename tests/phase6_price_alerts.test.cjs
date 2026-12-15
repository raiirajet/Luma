const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const load = Module._load;
const now = 1797240000000;
const stamp = n => ({toMillis:()=>n});
Module._load = function(name, ...args) {
  if (name === 'firebase-admin/firestore') return {FieldPath:{documentId:()=> '__name__'}, FieldValue:{serverTimestamp:()=>stamp(now)}};
  if (name === 'firebase-functions/v2/https') return {HttpsError:class extends Error{}};
  return load.call(this,name,...args);
};
let handlers;
try { handlers = require('../functions/price-alerts'); } finally { Module._load=load; }
const {eligiblePriceDrop,currentDrop,favoriteOwner,enqueuePriceAlert,notifyFavorite,processPriceAlertsHandler}=handlers;
const before = {category:'vehicles',status:'active',uid:'seller',price:20000,title:'Car'};
const after = {...before,price:18000};
function mock(initial={}) {
  const rows=new Map(Object.entries(initial));
  const ref=path=>({path,id:path.split('/').at(-1),get:async()=>snap(path),create:async data=>{if(rows.has(path))throw Object.assign(new Error('exists'),{code:6});rows.set(path,data);}});
  const snap=path=>({id:ref(path).id,ref:ref(path),exists:rows.has(path),data:()=>rows.get(path),get:k=>rows.get(path)?.[k]});
  function query(paths,max=Infinity){return {orderBy:()=>query(paths,max),limit:n=>query(paths,n),startAfter:r=>query(paths.filter(p=>p>r.path),max),get:async()=>{const page=paths.slice(0,max);return {docs:page.map(snap),size:page.length};}};}
  const db={doc:ref,collection:name=>({doc:id=>ref(`${name}/${id}`),orderBy:()=>query([...rows.keys()].filter(p=>p.startsWith(`${name}/`)&&rows.get(p).queuedAt).sort())}),collectionGroup:name=>query([...rows.keys()].filter(p=>p.split('/').at(-2)===name).sort()),getAll:async(...refs)=>refs.map(r=>snap(r.path)),runTransaction:async f=>f({get:async r=>snap(r.path),getAll:async(...refs)=>refs.map(r=>snap(r.path)),create:(r,d)=>{assert(!rows.has(r.path));rows.set(r.path,d);},update:(r,d)=>rows.set(r.path,{...rows.get(r.path),...d}),set:(r,d)=>rows.set(r.path,d)})};
  return {db,rows,ref,snap};
}
const flag='marketplaceRelease/v1_9';
const jobData={listingId:'car',sellerUid:'seller',price:18000,previousPrice:20000,changedAt:stamp(now-1000),queuedAt:stamp(now-1000)};
const base={'listings/car':after,[flag]:{priceAlertsEnabled:true},'priceAlertJobs/job':jobData,'users/buyer/favorites/car':{createdAt:stamp(now-2000)},'users/buyer/data/priceAlerts':{enabled:true,updatedAt:stamp(now-3000)}};
test('only positive active same-owner price reductions qualify',()=>{
 assert(eligiblePriceDrop(before,after)); assert(!eligiblePriceDrop(after,before)); assert(!eligiblePriceDrop(before,{...after,status:'paused'})); assert(!eligiblePriceDrop(before,{...after,uid:'intruder'}));assert(!eligiblePriceDrop(before,{...after,price:0}));
 assert(currentDrop(jobData,after));assert(!currentDrop(jobData,before));assert.equal(favoriteOwner({path:'other/buyer/favorites/car'},'car'),null);
});
test('flag default off and event replay produces only one queued job',async()=>{
 const m=mock();const s=(row)=>({exists:true,id:'car',data:()=>row,get:k=>row[k],updateTime:stamp(now-1000)});const e={id:'event',data:{before:s(before),after:s(after)}};
 await enqueuePriceAlert(m.db,e,()=>now);assert.equal(m.rows.size,0);m.rows.set(flag,{priceAlertsEnabled:true});await enqueuePriceAlert(m.db,e,()=>now);await enqueuePriceAlert(m.db,e,()=>now);assert.equal([...m.rows.keys()].filter(p=>p.startsWith('priceAlertJobs/')).length,1);
});
test('notification is idempotent and rechecks favorite, moderation, account, flag and current price',async()=>{
 for (const change of [null,'removed','hold','restricted','late','stale','disabled','owner','optout','lateOptin']) {
  const m=mock(base);let ref=m.ref('users/buyer/favorites/car');
  if(change==='removed')m.rows.delete(ref.path);
  if(change==='hold')m.rows.set('listingModeration/car',{});
  if(change==='restricted')m.rows.set('accountRestrictions/buyer',{active:true});
  if(change==='late')m.rows.set(ref.path,{createdAt:stamp(now)});
  if(change==='stale')m.rows.set('listings/car',before);
  if(change==='disabled')m.rows.set(flag,{priceAlertsEnabled:false});
  if(change==='optout')m.rows.set('users/buyer/data/priceAlerts',{enabled:false,updatedAt:stamp(now-3000)});
  if(change==='lateOptin')m.rows.set('users/buyer/data/priceAlerts',{enabled:true,updatedAt:stamp(now)});
  if(change==='owner')ref=m.ref('users/seller/favorites/car');
  await notifyFavorite(m.db,m.snap('priceAlertJobs/job'),ref);await notifyFavorite(m.db,m.snap('priceAlertJobs/job'),ref);
  const notices=[...m.rows.keys()].filter(p=>p.includes('/notifications/'));assert.equal(notices.length,change?0:1,change);
  if(!change)assert.equal(m.rows.get(notices[0]).kind,'priceDrop');
 }
});
test('scheduler delivers only matching favorites and marks completed jobs',async()=>{
 const m=mock({...base,'users/unrelated/favorites/other':{createdAt:stamp(now-2000)}});const run=processPriceAlertsHandler(m.db,()=>now);await run();await run();assert(m.rows.get('users/buyer/notifications/job'));assert(!m.rows.has('users/unrelated/notifications/job'));assert(!m.rows.get('priceAlertJobs/job').queuedAt);
});

test('sparse favorite results across pages are not truncated or duplicated',async()=>{
 const other=Object.fromEntries(Array.from({length:105},(_,i)=>[`users/a${String(i).padStart(3,'0')}/favorites/other`,{createdAt:stamp(now-2000)}]));
 const m=mock({...base,...other});const run=processPriceAlertsHandler(m.db,()=>now);await run();assert(!m.rows.has('users/buyer/notifications/job'));assert(m.rows.get('priceAlertJobs/job').cursor);await run();await run();assert(m.rows.has('users/buyer/notifications/job'));assert.equal([...m.rows.keys()].filter(p=>p.includes('/notifications/')).length,1);
});

test('Radar client requires explicit server acknowledgment and isolates switched accounts', async()=>{
 const {createLimbaMarketplace}=await import('../limba-market-ui.js');
 const item={name:'Golf',filters:{make:'VW'},countries:['HR']}, callbacks=[];
 let response={enabled:true},request;
 const user={uid:'buyer',emailVerified:true};
 const modules={collection:(...args)=>args,query:(...args)=>args,where:()=>null,orderBy:()=>null,limit:()=>null,
  onSnapshot:(query,success)=>{callbacks.push(success);return()=>{};},httpsCallable:()=>async data=>{request=data;return {data:response};}};
 const state={user,fb:{modules,db:{},functions:{}},filters:{make:''},searches:[item],radarPriceDropsEnabled:true};
 const ui=createLimbaMarketplace({state,el:()=>null,h:String,number:String,L:String,renderSavedSearches:()=>{},toast:()=>{}});
 ui.connectAccount(user);
 callbacks[1]({docs:[{data:()=>item}]});
 assert.match(ui.savedAlertButton(item,0),/radarPriceOn/);
 assert.equal(await ui.toggleRadarPrice(0),false);
 assert.match(ui.savedAlertButton(item,0),/radarPriceOn/);
 response={enabled:true,priceDrops:true};
 assert.equal(await ui.toggleRadarPrice(0),true);assert.equal(request.priceDrops,true);
 assert.match(ui.savedAlertButton(item,0),/radarPriceOff/);
 assert.equal(await ui.setRadarInterval(0,60),false);
 response={enabled:true,intervalMinutes:60};
 assert.equal(await ui.setRadarInterval(0,60),true);assert.equal(request.intervalMinutes,60);
 assert.match(ui.savedAlertButton(item,0),/value="60" selected/);
 response={enabled:true,paused:true};assert.equal(await ui.toggleRadarPause(0),true);assert.equal(request.paused,true);assert.match(ui.savedAlertButton(item,0),/radarResume/);
 state.user={uid:'other',emailVerified:true};ui.connectAccount(state.user);
 callbacks[1]({docs:[{data:()=>({...item,priceDrops:true})}]});
 assert.doesNotMatch(ui.savedAlertButton(item,0),/radarPriceOff/);
});

test('per-vehicle rules require prior consent, EUR target and percentage together',()=>{
 const {matchesPriceSettings,eligibleAvailability}=require('../functions/price-alerts');
 const settings={enabled:true,targetPrice:18000,minPercent:10,updatedAt:stamp(now-2000)};
 assert(matchesPriceSettings(jobData,settings,true));assert(!matchesPriceSettings(jobData,settings,false));
 assert(!matchesPriceSettings(jobData,{...settings,targetPrice:17999},true));assert(!matchesPriceSettings(jobData,{...settings,minPercent:11},true));
 assert(!matchesPriceSettings(jobData,{...settings,enabled:false},true));assert(!matchesPriceSettings(jobData,{...settings,updatedAt:stamp(now)},true));
 assert(eligibleAvailability({...before,status:'paused'},after));assert(!eligibleAvailability({...before,status:'paused'},{...after,uid:'other'}));
 assert(!matchesPriceSettings({...jobData,kind:'availableAgain'},null,true));assert(matchesPriceSettings({...jobData,kind:'availableAgain'},{...settings,availableAgain:true},true));
});

test('chart shows recorded prices at actual chronological offsets only',async()=>{const {priceChartGeometry}=await import('../limba-market-ui.js');assert.equal(priceChartGeometry([]),null);assert.equal(priceChartGeometry([{price:20,changedAt:stamp(5)}]),null);const g=priceChartGeometry([{price:10,changedAt:stamp(100)},{price:30,changedAt:stamp(10)},{price:20,changedAt:stamp(40)},{price:0,changedAt:stamp(80)}]);assert.equal(g.low,10);assert.equal(g.high,30);assert.equal(g.points.length,3);assert.equal(g.points[0][0],12);assert.equal(g.points[2][0],308);assert(g.points[1][0]<160);});

test('Limba Value never renders malformed or unsupported estimates',async()=>{const {validValueResult}=await import('../limba-market-ui.js');const row={source:'limba-asking-prices',status:'ok',count:6,asOf:100,oldestAt:10,newestAt:90,lower:100,median:150,upper:200,listingPrice:180,classification:'typical',quality:'limited',scope:'national',country:'HR',truncated:false};assert(validValueResult(row));assert(validValueResult({source:row.source,status:'insufficient',count:2,asOf:100}));for(const patch of [{count:5},{lower:200},{median:NaN},{source:'fake'},{classification:'guaranteed'},{classification:'below'},{country:'??'},{newestAt:200},{asOf:91*86400000+100},{quality:'high'}])assert(!validValueResult({...row,...patch}));});


test('Radar replacement requires explicit acknowledgment and rejects stale accounts',async()=>{
 const {createLimbaMarketplace}=await import('../limba-market-ui.js');const item={name:'Golf',filters:{make:'VW'},countries:['HR']},target={...item,name:'New Golf'};
 const user={uid:'buyer',emailVerified:true},callbacks=[];let response={enabled:true},request,resolve;
 const modules={collection:(...args)=>args,query:(...args)=>args,where:()=>null,orderBy:()=>null,limit:()=>null,onSnapshot:(q,success)=>{callbacks.push(success);return()=>{};},httpsCallable:()=>async data=>{request=data;return resolve?await new Promise(r=>{resolve=r;}):{data:response};}};
 const state={user,fb:{modules,db:{},functions:{}},filters:{make:''},searches:[item],radarEditingEnabled:true,radarDigestEnabled:true};
 const ui=createLimbaMarketplace({state,el:()=>null,h:String,number:String,L:String,renderSavedSearches:()=>{},toast:()=>{}});ui.connectAccount(user);
 const oldId='a'.repeat(64),newId='b'.repeat(64);callbacks[1]({docs:[{id:oldId,data:()=>item}]});
 assert.match(ui.savedAlertButton(item,0),/radarEdit/);assert.match(ui.savedAlertButton(item,0),/radarDigestHourly/);
 assert.equal(await ui.replaceRadar(item,target),false);assert.deepEqual(request.replaceFrom,item);
 response={enabled:true,alertId:newId,replacedAlertId:oldId};assert.equal(await ui.replaceRadar(item,target),true);
 resolve=true;const pending=ui.replaceRadar(item,target);state.user={uid:'other',emailVerified:true};ui.connectAccount(state.user);resolve({data:response});assert.equal(await pending,false);
});
