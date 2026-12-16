const test=require('node:test');
const assert=require('node:assert/strict');
const {parseSearch,selectedFilters,publicFacts,modelProposal,reserve}=require('./limba-ai');
test('explicit limits and seller-equipment drivetrain token',()=>{
 assert.deepEqual(parseSearch("sportlicher SUV mit Allrad, maximal 80'000 km, unter 35'000 Euro"),{body:'suv',mileageTo:'80000',priceTo:'35000',equipmentTerm:'Allrad'});
 assert.deepEqual(parseSearch('BMW or Audi'),{});
 assert.deepEqual(parseSearch('phone 123456789'),{});
 assert.deepEqual(parseSearch('under 35000 EUR diesel automatic'),{fuel:'diesel',transmission:'automatic',priceTo:'35000'});
 assert.deepEqual(parseSearch('kein Diesel'),{});
});
test('external output cannot invent a filter or data',()=>{
 assert.throws(()=>selectedFilters({body:'suv'},{keys:['uid']}));
 assert.throws(()=>selectedFilters({body:'suv'},{keys:['body','body']}));
 assert.deepEqual(selectedFilters({body:'suv',priceTo:'30000'},{keys:['body']}),{body:'suv'});
 assert.deepEqual(publicFacts({make:'BMW',price:30000,uid:'secret',contactEmail:'private@example.test',description:'private',batteryCapacityKwh:-1}),{make:'BMW',price:30000});
});
test('provider receives only recognized criteria and no raw text',async()=>{
 const fake=async(url,opts)=>{assert.equal(url,'https://api.openai.com/v1/responses');const body=JSON.parse(opts.body);assert.equal(body.store,false);assert.equal(body.max_output_tokens,200);assert.deepEqual(JSON.parse(body.input),{recognizedFilters:{body:'suv'}});return {ok:true,text:async()=>JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'{"keys":["body"]}'}]}]})};};
 assert.deepEqual(await modelProposal({body:'suv'},'fake',fake),{body:'suv'});
});
test('quota blocks disabled flags, restricted accounts and global paid budget',async()=>{
 const snapshot=row=>({get:key=>row[key]});
 const db=(flag,account={},quota={},total={})=>({doc:path=>path,runTransaction:fn=>fn({getAll:async()=>[flag,account,{},quota,total].map(snapshot),set:()=>{}})});
 await assert.rejects(reserve(db({}), 'u',false,()=>0));
 await assert.rejects(reserve(db({limbaAiEnabled:true},{active:true}), 'u',false,()=>0));
 await assert.rejects(reserve(db({limbaAiEnabled:true,limbaAiModelEnabled:true},{},{},{day:0,paid:100}), 'u',true,()=>0));
 await assert.rejects(reserve(db({limbaAiEnabled:true},{},{hour:0,count:6}), 'u',false,()=>0));
 await reserve(db({limbaAiEnabled:true}), 'u',false,()=>0);
});

const {safeText,validateTextDraft,modelText}=require('./limba-ai');
test('text draft guards: own source preview and no obvious contacts or changed numbers',async()=>{
 const source='Vehicle has 80000 km and 150 PS.';
 assert.equal(safeText(source),true);
 assert.equal(safeText('Call me at +41 79 555 12 34'),false);
 assert.equal(safeText('Mail seller@example.com for info'),false);
 assert.throws(()=>validateTextDraft(source,{text:'Auto hat 90000 km und 150 PS.'}));
 assert.throws(()=>validateTextDraft(source,{text:'Auto hat 80000 km und 150 PS.',extra:true}));
 assert.equal(validateTextDraft(source,{text:'Auto hat 80000 km und 150 PS.'}),'Auto hat 80000 km und 150 PS.');
 const fake=async(url,opts)=>{const body=JSON.parse(opts.body);assert.deepEqual(JSON.parse(body.input),{task:'translate',language:'de',source});assert.equal(body.store,false);return {ok:true,text:async()=>JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'{"text":"Auto hat 80000 km und 150 PS."}'}]}]})};};
 assert.equal(await modelText(source,'translate','de','fake',fake),'Auto hat 80000 km und 150 PS.');
});

const {questionFields}=require('./limba-ai');
test('fact questions select only recognized data, never guess missing facts',()=>{
 assert.deepEqual(questionFields('Welche Reichweite und Batterie?'),['electricRangeKm','batteryCapacityKwh']);
 assert.deepEqual(questionFields('What is the warranty?'),['warrantyStatus']);
 assert.deepEqual(questionFields('Ποια είναι η τιμή;'),['price']);
 assert.deepEqual(questionFields('tell me something new'),[]);
});

test('technical filters preserve explicit units and do not infer vague efficiency',()=>{
 assert.deepEqual(parseSearch('SUV maximal 6,5 l/100 km mindestens 150 PS unter 35000 EUR'),{body:'suv',priceTo:'35000',consumptionTo:'6.5',powerFrom:'150'});
 assert.deepEqual(parseSearch('electric at least 65 kWh under 19 kWh/100 km'),{fuel:'electric',batteryCapacityFrom:'65',electricConsumptionTo:'19'});
 assert.deepEqual(parseSearch('SUV niedriger Verbrauch'),{body:'suv'});
 assert.deepEqual(parseSearch('без дизел'),{});
 assert.deepEqual(parseSearch('автоматик до 30000 eur'),{transmission:'automatic',priceTo:'30000'});
});

const {comparisonSelection,engineFacts}=require('./limba-ai');
test('engine comparison accepts two to four distinct valid IDs and limits facts',()=>{
 assert.deepEqual(comparisonSelection(['a','b']),['a','b']);
 for(const bad of [[],['a'],['a','a'],['a','a/b'],['a','b','c','d','e']])assert.throws(()=>comparisonSelection(bad));
 assert.deepEqual(engineFacts({make:'BMW',power:150,price:30000,uid:'private',equipmentText:'AWD',description:'private',electricRangeKm:-1}),{make:'BMW',power:150,equipmentText:'AWD'});
 assert.deepEqual(parseSearch('kabriolet'),{});
 assert.deepEqual(parseSearch('at least 150 hp'),{});
});

assert.deepEqual(parseSearch('SUV 4x4'),{body:'suv',equipmentTerm:'4x4'});
assert.deepEqual(parseSearch('mindestens 1800 cm³'),{capacityFrom:'1800'});


test('electric-range cues never silently become mileage constraints',()=>{
 assert.deepEqual(parseSearch('Elektro Reichweite mindestens 400 km'),{fuel:'electric',rangeFrom:'400'});
 assert.deepEqual(parseSearch('electric at least 400 km range'),{fuel:'electric',rangeFrom:'400'});
 assert.deepEqual(parseSearch('electric range under 400 km'),{fuel:'electric'});
 assert.deepEqual(parseSearch('Reichweite mindestens 400 km'),{});
 assert.deepEqual(parseSearch('electric range at least 400 km mileage under 80000 km'),{fuel:'electric',rangeFrom:'400',mileageTo:'80000'});
 assert.deepEqual(parseSearch('electric range at least 3000 km'),{fuel:'electric'});
});


test('range questions do not request odometer facts solely because of km units',()=>{
 assert.deepEqual(questionFields('Welche Reichweite in km?'),['electricRangeKm']);
 assert.deepEqual(questionFields('What is the mileage and range in km?'),['mileage','electricRangeKm']);
 assert.deepEqual(questionFields('Какой пробег?'),['mileage']);
});

test('explicit labelled model-year bounds are not inferred from unrelated numbers',()=>{
 assert.deepEqual(parseSearch('BMW Baujahr ab 2020'),{make:'BMW',yearFrom:'2020'});
 assert.deepEqual(parseSearch('electric year from 2020 year up to 2024'),{fuel:'electric',yearFrom:'2020',yearTo:'2024'});
 assert.deepEqual(parseSearch('BMW 2020'),{make:'BMW'});
 assert.deepEqual(parseSearch('Baujahr ab 2025 Baujahr bis 2020'),{});
 assert.deepEqual(parseSearch('year from 1800'),{});
 assert.deepEqual(parseSearch('kein BMW Baujahr ab 2020'),{});
});

test('known model phrases are catalog-scoped and conflicting explicit choices decline',()=>{
 assert.deepEqual(parseSearch('Toyota Corolla unter 20000 EUR'),{make:'Toyota',model:'Corolla',priceTo:'20000'});
 assert.deepEqual(parseSearch('BMW X3 Diesel'),{make:'BMW',model:'X3',fuel:'diesel'});
 assert.deepEqual(parseSearch('VW Golf Automatik'),{make:'Volkswagen',model:'Golf',transmission:'automatic'});
 assert.deepEqual(parseSearch('BMW unknown-model'),{make:'BMW'});
 assert.deepEqual(parseSearch('SUV BMW Audi'),{});
 assert.deepEqual(parseSearch('BMW Diesel Benzin'),{});
 assert.deepEqual(parseSearch('BMW Automatik manuell'),{});
 assert.deepEqual(parseSearch('BMW unter 20000 EUR unter 30000 EUR'),{});
 assert.deepEqual(parseSearch('BMW ab 30000 EUR unter 20000 EUR'),{});
});


test('conflicting technical, year, model and equipment criteria never broaden a search',()=>{
 for(const prompt of ['BMW mindestens 150 PS mindestens 180 PS','SUV maximal 6 l/100 km maximal 7 l/100 km','BMW Baujahr ab 2020 Baujahr ab 2022','BMW X3 BMW X5','SUV quattro xDrive','BMW mindestens 200 PS maximal 150 PS'])assert.deepEqual(parseSearch(prompt),{},prompt);
 assert.deepEqual(parseSearch('BMW X3 BMW X3 mindestens 150 PS mindestens 150 PS'),{make:'BMW',model:'X3',powerFrom:'150'});
 assert.deepEqual(parseSearch('SUV maximal 6,5 l/100 km mindestens 150 PS'),{body:'suv',consumptionTo:'6.5',powerFrom:'150'});
});

test('text drafts recheck owner text and deletion state after provider returns',async()=>{
 const {limbaAiTextHandler}=require('./limba-ai');
 const source='Vehicle has 80000 km and 150 PS.';
 const flags={limbaAiEnabled:true,limbaAiModelEnabled:true,limbaAiTextEnabled:true};
 for(const change of ['none','text','owner','deletion']){
  const rows={'listings/car':{uid:'owner',category:'vehicles',status:'active',make:'BMW',model:'X3',description:source},'marketplaceRelease/v1_9':flags};
  let revision=0;
  const snapshot=path=>({ref:db.doc(path),exists:Object.hasOwn(rows,path),data:()=>rows[path],get:k=>rows[path]?.[k],updateTime:{isEqual:other=>other?.revision===revision,revision}});
  const db={doc:path=>({path,get:async()=>snapshot(path)}),getAll:async(...refs)=>refs.map(ref=>snapshot(ref.path)),runTransaction:async fn=>fn({getAll:async(...refs)=>refs.map(ref=>snapshot(ref.path)),set:()=>{}})};
  const handler=limbaAiTextHandler(db,{clock:()=>0,provider:async()=>{
   if(change==='text'){rows['listings/car'].description='Vehicle has 90000 km and 150 PS.';revision++;}
   if(change==='owner'){rows['listings/car'].uid='other';revision++;}
   if(change==='deletion')rows['privacyDeletionRequests/owner']={status:'approved'};
   return source;
  }});
  const request={auth:{uid:'owner',token:{email_verified:true}},data:{mode:'improve',listingId:'car',source,locale:'en',consent:true}};
  if(change==='none')assert.equal((await handler(request)).draft,source);
  else await assert.rejects(handler(request),{code:change==='deletion'?'permission-denied':'aborted'});
 }
});

test('explicit non-EUR budgets do not silently broaden assistant searches',()=>{
 for(const prompt of ['BMW unter 30000 CHF','Toyota unter 30000 Franken','SUV under $30000','BMW under 30000 GBP','SUV unter 30000 EUR und 40000 CHF'])assert.deepEqual(parseSearch(prompt),{},prompt);
 assert.deepEqual(parseSearch('try BMW under 30000 EUR'),{make:'BMW',priceTo:'30000'});
});


test('explicit EUR prefixes retain budget limits without a currency conversion',()=>{
 assert.deepEqual(parseSearch('BMW unter EUR 30’000'),{make:'BMW',priceTo:'30000'});
 assert.deepEqual(parseSearch('SUV under €25000'),{body:'suv',priceTo:'25000'});
 assert.deepEqual(parseSearch('BMW unter CHF 30’000'),{});
});
