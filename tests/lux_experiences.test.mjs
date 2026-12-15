import assert from 'node:assert/strict';
import {LUX,lux} from '../limba-lux.js';
import {createLimbaMarketplace} from '../limba-market-ui.js';
for (const lang of ['de','en','sq','tr','el','sr-Latn','sr-Cyrl','sl','hr','mk','bs','cnr','bg','ro']) {
 assert.ok(LUX[lang],lang);
 assert.equal(Object.keys(LUX[lang]).length,Object.keys(LUX.de).length);
 for(const k of Object.keys(LUX.de))assert.ok(LUX[lang][k]?.trim(),lang+' '+k);
 assert.ok(lux('vehiclePass',lang));
}
assert.equal(lux('borderless','de'),'borderless');

const savedSearch = {name:'Nissan', filters:{make:'Nissan',model:''}, countries:['BA','AL']};
const matchingAlert = {name:'Nissan', filters:{make:' Nissan '}, countries:['AL','BA']};
const deviceAlert = {name:'Alfa Romeo', filters:{make:'Alfa Romeo',model:''}, countries:['ME']};
const listeners = new Map();
const calls = [];
const state = {
 user:{uid:'buyer', emailVerified:true}, searches:[savedSearch], filters:{make:'', model:''},
 fb:{functions:{}, modules:{
  collection:(_db,...path)=>path.join('/'), query:path=>path, where:(...args)=>args, orderBy:()=>null, limit:()=>null,
  onSnapshot:(path,callback)=>{listeners.set(path,callback);return ()=>listeners.delete(path)},
  httpsCallable:(_instance,name)=>async data=>{calls.push({name,data});return {data:{enabled:data.enabled}}}
 }}
};
const badges = new Map();
for(const id of ['navChatCount','headerNotificationCount']) badges.set(id,{textContent:'',hidden:true,classList:{toggle(_name,hidden){badges.get(id).hidden=hidden;}}});
const marketplace=createLimbaMarketplace({el:id=>badges.get(id)||null,state,h:String,L:String,number:String,toast:()=>{},renderSavedSearches:()=>{}});
marketplace.connectAccount(state.user);
const threadSnapshot=listeners.get('chatThreads');
const snapshot=rows=>({docs:rows.map(value=>({id:'test',data:()=>value}))});
threadSnapshot(snapshot([
 {lastSenderUid:'seller',buyerUid:'buyer',messageSequence:3,buyerReadSequence:2},
 {lastSenderUid:'buyer',buyerUid:'buyer',messageSequence:4,buyerReadSequence:0},
 {lastSenderUid:'seller',buyerUid:'buyer',messageSequence:2,buyerReadSequence:2}
]));
assert.equal(badges.get('navChatCount').textContent,'1');
listeners.get('users/buyer/notifications')(snapshot([{read:false},{read:true}]));
assert.equal(badges.get('headerNotificationCount').textContent,'1');
listeners.get('users/buyer/searchAlerts')({docs:[matchingAlert,deviceAlert].map(value=>({data:()=>value}))});
assert.deepEqual(marketplace.orphanedAlerts(),[deviceAlert]);
assert.match(marketplace.savedAlertButton(deviceAlert,0,true),/data-orphan-alert="0" aria-pressed="true"/);
await marketplace.toggleAlert(0,true);
assert.deepEqual(calls,[{name:'setSavedSearchAlert',data:{...deviceAlert,enabled:false}}]);
assert.deepEqual(marketplace.orphanedAlerts(),[]);
assert.equal(marketplace.hasAlert(savedSearch),true);
state.user=null;
marketplace.connectAccount(null);
assert.equal(badges.get('navChatCount').hidden,true);
assert.equal(badges.get('headerNotificationCount').hidden,true);
threadSnapshot(snapshot([{lastSenderUid:'seller',buyerUid:'buyer',messageSequence:10}]));
assert.equal(badges.get('navChatCount').hidden,true);
console.log('PASS Limba experiences: translations, saved search alerts, scoped unread badges and sign-out');
