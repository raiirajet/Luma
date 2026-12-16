const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
class HttpsError extends Error { constructor(code,message,details){super(message);this.code=code;this.details=details;} }
class Timestamp { constructor(seconds,nanoseconds){this.seconds=seconds;this.nanoseconds=nanoseconds;} toMillis(){return this.seconds*1000+this.nanoseconds/1e6;} }
const original=Module._load;
Module._load=function(name,...args){
 if(name==='firebase-admin/firestore')return {FieldPath:{documentId:()=> '__name__'},FieldValue:{serverTimestamp:()=>123},Timestamp};
 if(name==='firebase-functions/v2/https')return {HttpsError};
 if(name==='firebase-functions')return {logger:{error(){},warn(){}}};
 return original.call(this,name,...args);
};
let search,orderHandler,photoOrderFields;
try { ({firestoreListingSearchHandler:search}=require('../functions/firestore-listing-search')); ({reorderListingPhotosHandler:orderHandler,photoOrderFields}=require('../functions/listing-photo-order')); }
finally {Module._load=original;}
const cmp=(a,b)=>a instanceof Timestamp?(a.seconds-b.seconds||a.nanoseconds-b.nanoseconds):a<b?-1:a>b?1:0;
function database(rows){
 let reads=0;
 const docs=rows.map(([id,data])=>({id,exists:true,data:()=>data,get:k=>data[k]}));
 function q(filter=[],sort=[],cap=Infinity,after=null){
  return {where:(f,o,v)=>{assert.equal(o,'==');return q([...filter,[f,v]],sort,cap,after)},orderBy:(f,d)=>q(filter,[...sort,[f,d]],cap,after),limit:n=>q(filter,sort,n,after),startAfter:(...values)=>q(filter,sort,cap,values),get:async()=>{
   const compare=(a,b)=>{for(let i=0;i<sort.length;i++){let c=cmp(a[i],b[i]);if(c)return sort[i][1]==='desc'?-c:c;}return 0};
   const keys=d=>sort.map(([field])=>field==='__name__'?d.id:d.get(field));
   const hits=docs.filter(d=>filter.every(([f,v])=>d.get(f)===v)).sort((a,b)=>compare(keys(a),keys(b))).filter(d=>!after||compare(keys(d),after)>0).slice(0,cap);
   reads+=hits.length;return {docs:hits};
  }};
 }
 return {collection:name=>{assert.equal(name,'listings');return q()},get reads(){return reads}};
}
const rows=Array.from({length:1205},(_,i)=>[`id-${String(i).padStart(4,'0')}`,{status:'active',category:'vehicles',createdAt:new Timestamp(1700000000+Math.floor(i/3),i%3),make:i===15||i===701?'Škoda':'BMW',model:'Octavia',title:'Car',price:1000+Math.floor(i/4),country:'HR',city:'Zagreb',uid:'owner-secret',contactEmail:'private@example.test'}]);
rows.push(['demo-bad',{...rows[0][1],isDemo:true}],['paused',{...rows[0][1],status:'paused'}],['noncar',{...rows[0][1],category:'other'}]);
async function collect(input){
 const db=database(rows),handler=search(db),found=[];let cursor=null,pages=0,empty=0;
 do{const before=db.reads;const page=await handler({data:{...input,...(cursor?{cursor}:{})}});assert(db.reads-before<=96);assert(page.items.length<=24);if(!page.items.length&&page.nextCursor)empty++;assert(!page.nextCursor||page.nextCursor!==cursor);cursor=page.nextCursor;found.push(...page.items);assert(++pages<100); }while(cursor);
 return {found,empty,pages};
}
test('1205 vehicles: recent, ascending and descending prices, stable ties, no duplicates or private fields',async()=>{
 for(const sort of ['recent','priceLow','priceHigh']){
  const {found}=await collect({filters:{},countries:[],sort});assert.equal(found.length,1205);assert.equal(new Set(found.map(x=>x.id)).size,1205);
  assert(found.every(c=>!('uid' in c)&&!('contactEmail' in c)&&c.status==='active'));
  for(let i=1;i<found.length;i++){const a=found[i-1],b=found[i];assert(sort==='priceLow'?a.price<=b.price:sort==='priceHigh'?a.price>=b.price:a.createdAt>=b.createdAt);}
 }
});
test('rare matches beyond 300: empty intermediate pages continue, aliases and country filter retained',async()=>{
 const {found,empty}=await collect({filters:{make:'Skoda',priceFrom:'1000'},countries:['HR'],sort:'recent'});assert.equal(found.length,2);assert(empty>0);assert.deepEqual(found.map(x=>x.id),['id-0701','id-0015']);
});
test('cursor cannot be reused for another filter or sort, invalid shape rejected',async()=>{
 const handler=search(database(rows));const input={filters:{},countries:[],sort:'recent'};const page=await handler({data:input});
 for(const cursor of ['!', 'e30', 'a'.repeat(1025)])await assert.rejects(handler({data:{...input,cursor}}),{code:'invalid-argument'});
 await assert.rejects(handler({data:{...input,filters:{make:'BMW'},cursor:page.nextCursor}}),{code:'invalid-argument'});
 await assert.rejects(handler({data:{...input,sort:'priceLow',cursor:page.nextCursor}}),{code:'invalid-argument'});
});
const photos=['https://example.test/a.jpg','https://example.test/b.jpg','https://example.test/c.jpg'];
const car={uid:'alice',category:'vehicles',images:photos,image:photos[0],photoDetails:{0:{kind:'damage',note:'a'},2:{kind:'other',note:'c'}}};
test('photo order moves cover and metadata, does not change files or add URLs',()=>{
 assert.deepEqual(photoOrderFields(car,photos,[2,0,1]),{images:[photos[2],photos[0],photos[1]],image:photos[2],photoDetails:{0:car.photoDetails[2],1:car.photoDetails[0]}});
 for(const order of [[0,0,1],[0,1,3],[0,1,'2'],[0,1]])assert.throws(()=>photoOrderFields(car,photos,order),{code:'invalid-argument'});
 assert.throws(()=>photoOrderFields(car,[...photos].reverse(),[0,1,2]),{code:'aborted'});
});
test('photo-order transaction denies anonymous, foreign, unverified, restricted and held accounts',async()=>{
 let restriction=false,hold=false,deletion='pending',updated;
 const db={doc:path=>path,runTransaction:async fn=>fn({getAll:async()=>[{exists:true,get:k=>car[k],data:()=>car},{get:()=>restriction},{exists:hold},{get:k=>k==='status'?deletion:undefined}],update:(ref,fields)=>{assert.equal(ref,'listings/car');updated=fields;}})};
 const handler=orderHandler(db),data={listingId:'car',expected:photos,order:[1,2,0]};const req=(uid,verified=true)=>({auth:{uid,token:{email_verified:verified}},data});
 await assert.rejects(handler({data}),{code:'unauthenticated'});await assert.rejects(handler(req('bob')),{code:'permission-denied'});await assert.rejects(handler(req('alice',false)),{code:'failed-precondition'});
 restriction=true;await assert.rejects(handler(req('alice')),{code:'permission-denied'});restriction=false;hold=true;await assert.rejects(handler(req('alice')),{code:'permission-denied'});hold=false;
 for(const status of ['approved','processing','completed']){deletion=status;await assert.rejects(handler(req('alice')),{code:'permission-denied'});}deletion='pending';
 assert.equal(updated,undefined);assert.deepEqual(await handler(req('alice')),{ok:true});assert.equal(updated.image,photos[1]);
});
