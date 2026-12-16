const test=require('node:test'),assert=require('node:assert/strict');
const {listingSignals,chatSignals}=require('../fraud-signals');
test('bounded explainable hints are not sanctions',()=>{
 const subject={make:'VW',model:'Golf',country:'CH',fuel:'petrol',transmission:'manual',body:'hatchback',condition:'used',year:2020,mileage:50000,power:100,price:5000,description:'A sufficiently long and matching vehicle description',images:['same-ref']};
 assert.deepEqual(listingSignals(subject,[{...subject}],{status:'ok',count:6,median:10000,lower:8000},[{previousPrice:10000,price:5000}]),['riskLowPrice','riskPriceChange','riskDuplicateListing','riskSamePhoto']);
 assert.deepEqual(listingSignals(subject,[],{status:'ok',count:5,median:10000,lower:8000},[]),[]);
 assert.deepEqual(listingSignals(subject,[{...subject,mileage:51000,images:[]}],null,[{previousPrice:0,price:5000}]),[]);
 const msg={text:'Please send advance payment via https://example.invalid'};
 assert.deepEqual(chatSignals([msg,msg,msg]),['riskPayment','riskLink','riskSpam']);
 assert.deepEqual(chatSignals([{text:'Hello, can I see the car?'}]),[]);
 assert.deepEqual(chatSignals([...Array(20).fill({text:'Hello'}),msg]),[]);
});
