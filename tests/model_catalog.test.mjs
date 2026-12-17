import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CAR_MAKES,CAR_MODELS,modelSuggestions,ENGINE_REFERENCE,engineReferences} from '../car-brands.js';
const native=JSON.parse(readFileSync('android/app/src/main/assets/brands.json','utf8'));
const web=CAR_MODELS;
assert.ok(native.makes.length>=600,'native makes');
assert.ok(CAR_MAKES.length>=600,'web makes');
assert.ok(Object.keys(native.models).length>=380,'model coverage');
assert.ok(Object.values(native.models).reduce((sum,a)=>sum+a.length,0)>=6600,'model count');
for(const make of ['Audi','Volkswagen','Toyota','Škoda','BMW','Mercedes-Benz']){
 assert.ok(native.models[make]?.length>=10,'native suggestions '+make);
 assert.ok(web[make]?.length>=10,'web suggestions '+make);
}
assert.ok(modelSuggestions('Audi').includes('RS6'),'Audi RS6 exists');
assert.ok(modelSuggestions('Audi').includes('RS e-tron GT'),'Audi RS e-tron GT exists');
assert.ok(modelSuggestions('BMW').includes('M5'),'BMW M5 exists');
assert.ok(modelSuggestions('Škoda').includes('Octavia'),'Škoda Octavia exists');
assert.equal(native.sources.version,'2026.11.12');
assert.match(readFileSync('app.js','utf8'),/name="modelExtension"/);
assert.match(readFileSync('firestore.rules','utf8'),/modelExtension/);
assert.match(readFileSync('android/app/src/main/java/ch/luma/auto/MainActivity.kt','utf8'),/modelExtension/);
console.log('PASS: offline car model catalogue, Android/web consistency and independent model-extension field');

assert.deepEqual(native.engineReference,ENGINE_REFERENCE);
assert.ok(Object.keys(ENGINE_REFERENCE).length>=4800);
assert.ok(engineReferences('VW','Golf',2015).some(x=>x.litres==='2.0'&&x.fuel==='Diesel'));
assert.deepEqual(engineReferences('VW','Golf',1984).filter(x=>x.fuel==='Electricity'),[]);
assert.deepEqual(engineReferences('VW','not a model',2015),[]);
assert.deepEqual(engineReferences('VW','Golf',0),[]);
console.log('PASS: exact year/make/model US reference and native parity');

// Synthetic reference exercises lookup only. Never install it into the app assets.
const {EEA_ENGINE_SNAPSHOT,eeaEngineRows}=await import('../eea-engine-reference.js');
const fs=await import('node:fs');
const path='android/app/src/main/assets/eea-engine-reference.json';
if(EEA_ENGINE_SNAPSHOT===null)assert.equal(fs.existsSync(path),false);
else assert.deepEqual(EEA_ENGINE_SNAPSHOT,JSON.parse(readFileSync(path,'utf8')));
const synthetic={schemaVersion:1,source:{authority:'EEA',status:'final',sha256:'a'.repeat(64),registrationYear:2024},models:[{make:'example',model:'a',variants:[{capacityCm3:null,powerKw:150,fuelSource:'electric'},{capacityCm3:1498,powerKw:110,fuelSource:'petrol'},{capacityCm3:0,powerKw:110,fuelSource:'invalid'}]}]};
assert.equal(eeaEngineRows(synthetic,'Example',' A ',2024).length,2);
assert.deepEqual(eeaEngineRows(synthetic,'Example','A',2023),[]);
assert.deepEqual(eeaEngineRows(null,'Example','A',2024),[]);
assert.deepEqual(eeaEngineRows({...synthetic,source:{...synthetic.source,status:'provisional'}},'Example','A',2024),[]);
console.log('PASS: optional EEA registration-year reference, validation and asset parity');

// A large confirmed inventory is independent of the comprehensive sell catalogue.
const {publicInventoryRows,LOCAL_RESULT_BATCH,localResultWindow}=await import('../limba-client-state.js');
const fleet=Array.from({length:701},(_,i)=>({id:'car-'+i,category:'vehicles',status:'active',make:i===700?'Toyota':'Audi',model:i===700?'Corolla':'A4',country:'HR',engineName:'2.0',fuel:'petrol',contactEmail:'not-a-facet'}));
const valid=publicInventoryRows([...fleet,{...fleet[0],id:'sold',status:'sold'},{...fleet[0],id:'blocked',status:'blocked'},{...fleet[0],id:'paused',status:'paused'},{...fleet[0],id:'preview',isPreview:true},{...fleet[0],id:'demo-injected'},{...fleet[0],id:'wrong-category',category:'other'},{...fleet[0],id:'missing-model',model:''}]);
assert.equal(valid.length,701);
assert.equal(valid.at(-1).make,'Toyota');
assert.equal(valid.at(-1).model,'Corolla');
assert.equal(valid.at(-1).contactEmail,undefined);
assert.equal(localResultWindow(valid,LOCAL_RESULT_BATCH).length,48);
assert.equal(localResultWindow(valid,LOCAL_RESULT_BATCH*2).length,96);
assert.ok(localResultWindow(valid,800).some(x=>x.id==='car-700'));
assert.ok(!publicInventoryRows(fleet.slice(0,-1)).some(x=>x.make==='Toyota'));
assert.ok(modelSuggestions('Toyota').includes('Corolla'));
const source=readFileSync('app.js','utf8');
assert.match(source,/const query=db\.query\(collection,db\.where\('status','==','active'\)\);/);
assert.match(source,/const source=offlinePreview\?state\.listings:confirmedInventory;/);
const nativeBackend=readFileSync('android/app/src/main/java/ch/luma/auto/LimbaFirebase.kt','utf8').split('fun watchPublic(')[1].split('fun watchOwned(')[0];
assert.ok(!nativeBackend.includes('.limit('));
assert.match(nativeBackend,/!it\.metadata\.hasPendingWrites\(\)/);
console.log('PASS: 701 active inventory entries, excluded inactive/private rows, no hard query cap, progressive cards');

const {inventoryAggregateRows,inventoryFacetCounts}=await import('../limba-client-state.js');
const baseFacet={country:'AL',make:'Audi',model:'A4',engineName:'2.0',fuel:'diesel',transmission:'automatic',body:'sedan',sellerType:'dealer'};
const indexed=inventoryAggregateRows([{...baseFacet,id:'a'.repeat(64),count:230},{...baseFacet,country:'HR',id:'b'.repeat(64),count:450},{...baseFacet,model:'A5',id:'c'.repeat(64),count:22},{...baseFacet,id:'d'.repeat(64),count:0},{...baseFacet,id:'e'.repeat(64),count:1.5},{...baseFacet,id:'private',count:99}]);
assert.equal(indexed.length,3);
const norm=s=>s.toLowerCase().trim(),canonical=s=>s;
assert.equal(inventoryFacetCounts(indexed,'make','','',norm,canonical).get('Audi'),702);
assert.equal(inventoryFacetCounts(indexed,'model','Audi','',norm,canonical).get('A4'),680);
assert.equal(inventoryFacetCounts(indexed.filter(row=>row.country==='HR'),'model','Audi','',norm,canonical).get('A4'),450);
assert.equal(inventoryFacetCounts(indexed,'model','BMW','',norm,canonical).size,0);
console.log('PASS: aggregate counts and country/make filtering');
