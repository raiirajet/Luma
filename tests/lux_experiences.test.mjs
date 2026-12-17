import assert from 'node:assert/strict';
import fs from 'node:fs';
import {icon,LIMBA_EXPERIENCE_ICONS,LIMBA_BRANDED_ICONS} from '../icons.js';
import {releaseText} from '../release-i18n.js';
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

// Verify the complete new vector catalogue and the existing original PNG inventory.
const root = new URL('../', import.meta.url);
const read = path => fs.readFileSync(new URL(path, root));
const nativeIcons=read('android/app/src/main/java/ch/luma/auto/LimbaExperienceIcons.kt').toString('utf8');
const keys=['showroom','drive','performance','garage','borderless','dealer','admin','vehicle_pass','comparison','radar','value','scan','trust','connect','mycar','ai_assistant'];
assert.deepEqual(Object.keys(LIMBA_EXPERIENCE_ICONS),keys);
for(const [name,paths] of Object.entries(LIMBA_EXPERIENCE_ICONS)){
 const row=nativeIcons.split('\n').find(line=>line.includes('"'+name+'" to listOf('));
 assert.ok(row,name);
 const nativePaths=[...row.matchAll(/intArrayOf\(([^)]+)\)/g)].map(m=>m[1].split(',').map(Number));
 assert.deepEqual(nativePaths,paths,name);
 assert.ok(paths.every(line=>line.length>=4&&line.length%2===0&&line.every(n=>Number.isInteger(n)&&n>=0&&n<=32)),name);
 if (LIMBA_BRANDED_ICONS.includes(name)) {
  assert.match(icon(name),/<img class="ui-icon experience-glyph limba-branded-icon /);
  const web=read('assets/limba/premium/'+name+'.png');
  const native=read('android/app/src/main/res/drawable-nodpi/limba_premium_'+name+'.png');
  assert.equal(web.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  assert.equal(web.readUInt32BE(16),192);assert.equal(web.readUInt32BE(20),192);
  assert.deepEqual(web,native,name);
  assert.ok(nativeIcons.includes('"'+name+'" to R.drawable.limba_premium_'+name));
 } else assert.match(icon(name),/<svg class="ui-icon experience-glyph /);
 assert.match(icon(name),/aria-hidden="true"/);
}
for(const name of ['home','vehicle_cards','search','filter','favorites','add_car','messages','notifications','profile','car','location','settings','info','back','camera','security','lock','map']){
 for(const path of ['assets/limba/icons/'+name+'.png','android/app/src/main/res/drawable-nodpi/limba_'+name+'.png']){
  assert.equal(read(path).subarray(0,8).toString('hex'),'89504e470d0a1a0a',path);
 }
}
assert.match(icon('home'),/assets\/limba\/icons\/home\.png/);
assert.match(icon('messages'),/assets\/limba\/icons\/messages\.png/);

 // Premium palette parity and collision-free repeated SVG rendering.
 const first=icon('admin','',false),second=icon('admin','',false);
 const gradientId=markup=>markup.match(/<linearGradient id="([^"]+)"/)?.[1];
 assert.ok(gradientId(first));
 assert.ok(gradientId(second));
 assert.notEqual(gradientId(first),gradientId(second));
 assert.ok(first.includes('url(#'+gradientId(first)+')'));
 for(const hex of ['8f9eb0','e1e8f0','a9b7c7','24364d']){
  assert.ok(first.includes('#'+hex),hex);
  assert.ok(nativeIcons.includes('0xff'+hex),hex);
 }
 assert.notDeepEqual(LIMBA_EXPERIENCE_ICONS.admin,LIMBA_EXPERIENCE_ICONS.trust);

assert.deepEqual(LIMBA_BRANDED_ICONS,["showroom","drive","garage","performance","borderless","radar","value","scan","trust","dealer","admin","vehicle_pass","comparison","connect","mycar","ai_assistant","language","export","delete","edit","share","check","undo"]);
const homeSource=read('android/app/src/main/java/ch/luma/auto/MainActivity.kt').toString();
const marketSource=homeSource.slice(homeSource.indexOf('private fun renderHome()'),homeSource.indexOf('private fun renderHome()')+4500);
for (const name of ['showroom','drive','garage','performance']) assert.ok(marketSource.includes('R.drawable.limba_premium_'+name),name);
const entryHTML=read('index.html').toString();
for (const name of ['showroom','drive','garage','performance','borderless']) {
 assert.ok(entryHTML.includes('data-experience-icon-tile="'+name+'"><img class="ui-icon experience-glyph limba-branded-icon" src="assets/limba/premium/'+name+'.png"'),name);
}
const nativeLocale=JSON.parse(read('android/app/src/main/assets/release-i18n.json'));
for(const lang of Object.keys(nativeLocale)){
 assert.ok(nativeLocale[lang].homeNav?.trim());
 assert.equal(releaseText(lang,'homeNav'),nativeLocale[lang].homeNav);
}
console.log('PASS original icon inventory, 16 vector concepts, shared geometry and 14 navigation translations');

// Account and settings must retain actual image elements and localized labels.
const accountSection=entryHTML.slice(entryHTML.indexOf('id="accountView"'),entryHTML.indexOf('id="settingsView"'));
for(const [id,asset] of [["navInbox","icons/messages"],["profileNotifications","icons/notifications"],["mobileSavedSearches","premium/radar"],["accountSignIn","icons/profile"]]){
 const button=accountSection.match(new RegExp('<button[^>]*id="'+id+'"[^>]*>[\\s\\S]*?<\\/button>'))?.[0];
 assert.ok(button?.includes('assets/limba/'+asset+'.png'),id);
}
for(const key of ["myAds","favoritesNav","yourSavedSearch","messages","notifications","settings","privacyTitle","privacyInfo","accountLogin","manageAccount","profileDetails","dealerPublicProfile","dealerStatistics","dealerMediaTitle","adminConsole","prefAccount","prefDesign","prefLanguage","prefCountries","prefCurrency","prefNotifications","prefPrivacy","prefSecurity","prefDealers","prefAdministration","prefHelp","prefApp","prefChangelog","filterCountry","driveSettings","helpWebsite","verifiedRequired","safeTrading"]) assert.ok(homeSource.includes('"'+key+'" -> R.drawable.limba_'),key);
assert.ok(homeSource.includes('actionIcon(tile, key)'));
assert.ok(homeSource.includes('actionIcon(header, key)'));
for(const cat of ["Account","Design","Countries","Notifications","Privacy","Dealers","Admin","App"]) assert.match(entryHTML,new RegExp('id="settingsCat'+cat+'"[^>]*><summary><img '));
assert.ok(read('app.js').toString().includes("$('accountSignInText').textContent"));

for(const name of ["dealer","admin","vehicle_pass","comparison","connect","mycar","ai_assistant","language","export","delete","edit","share","check","undo"]){
 const web=read('assets/limba/premium/'+name+'.png'), native=read('android/app/src/main/res/drawable-nodpi/limba_premium_'+name+'.png');
 assert.equal(web.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(web.readUInt32BE(16),192);assert.equal(web.readUInt32BE(20),192);assert.deepEqual(web,native,name);
 assert.ok(icon(name).includes('assets/limba/premium/'+name+'.png'),name);
 assert.ok(nativeIcons.includes('"'+name+'" to R.drawable.limba_premium_'+name),name);
}

assert.doesNotMatch(accountSection,/id="profile(?:Privacy|Admin)"/);
assert.match(entryHTML,/id="settingsPrivacyAccount"/);
assert.match(entryHTML,/id="settingsAdmin"/);
assert.equal((accountSection.match(/data-view="settings"/g)||[]).length,1);
assert.doesNotMatch(entryHTML,/id="settingsSecurityAccount"/);
