const test=require('node:test'),assert=require('node:assert/strict');
const {activitySignals,linkReputation,reviewedHosts}=require('../fraud-context');
const now=1700000000000,stamp=n=>({toMillis:()=>n});
const car={uid:'seller',createdAt:stamp(now-1000),make:'VW',model:'Golf',country:'CH',fuel:'petrol',transmission:'manual',body:'hatchback',condition:'used',year:2020,mileage:50000,power:100,price:5000,description:'A sufficiently long and matching vehicle description'};
test('bounded publication clues distinguish same-account bursts and cross-account duplicates',()=>{
 assert.deepEqual(activitySignals(car,[{...car},{...car,createdAt:stamp(now-10000)},{...car,uid:'other'}],now),['riskListingBurst','riskCrossAccountDuplicate']);
 assert.deepEqual(activitySignals(car,[{...car,uid:'other',price:5100},{...car,createdAt:stamp(now-61001)},{...car,createdAt:stamp(now+1)}],now),[]);
 assert.deepEqual(activitySignals({...car,createdAt:null},[{...car,uid:'other'}],now),[]);
 assert.deepEqual(activitySignals(car,[...Array(30).fill({...car,uid:'other',price:5100}),{...car,uid:'other'}],now),[]);
});
test('reviewed exact host matching is expiring, bounded, local and not a clean verdict',()=>{
 const valid={host:'risk.example',source:'synthetic fixture',reviewedAt:now-1000,expiresAt:now+1000};
 const config={entries:[valid,{...valid,host:'expired.example',expiresAt:now},{...valid,host:'future.example',reviewedAt:now+1},{...valid,host:'no-source.example',source:''}]};
 assert.deepEqual([...reviewedHosts(config,now)],['risk.example']);
 for(const text of ['https://risk.example/private?secret=1','HTTPS://RISK.EXAMPLE/','https://risk.example./'])assert.deepEqual(linkReputation([{text}],config,now),['riskListedDomain']);
 for(const text of ['https://risk.example.evil.example/','https://risk.example@other.example/','https://other.example/risk.example','https://expired.example/','https://future.example/','https://no-source.example/','https://sub.risk.example/','not a URL risk.example'])assert.deepEqual(linkReputation([{text}],config,now),[]);
 assert.deepEqual(linkReputation([{text:'https://risk.example/'}],{entries:Array(101).fill(valid)},now),[]);
 assert.deepEqual(linkReputation([...Array(20).fill({text:'hello'}),{text:'https://risk.example/'}],config,now),[]);
 assert.deepEqual(linkReputation([{text:'https://risk.example/'}],null,now),[]);
});
