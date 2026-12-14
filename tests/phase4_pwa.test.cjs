const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8');
const scope = 'https://example.test/limba/';
function harness() {
  const handlers = {}, stores = new Map(), calls = [];
  let offline = false;
  const old = `limba-offline:${scope}:old`;
  stores.set(old, new Map());stores.set('other-app', new Map());
  const caches = {
    async keys(){return [...stores.keys()]}, async delete(key){return stores.delete(key)},
    async open(key){ if (!stores.has(key)) stores.set(key, new Map()); const store=stores.get(key); return {
      async addAll(requests){ for(const req of requests){assert.equal(req.credentials,'omit');store.set(req.url,new Response(req.url.endsWith('.css')?'body{}':'<link href="offline.css">OFFLINE'));}},
      async match(req){return store.get(typeof req==='string'?req:req.url)?.clone();}
    };}
  };
  const network = async req => {calls.push(req.url); if(offline)throw Error('offline');return new Response('LIVE', {status:req.url.endsWith('/missing')?404:200});};
  vm.runInNewContext(code,{self:{registration:{scope},location:{origin:new URL(scope).origin},addEventListener:(type,fn)=>handlers[type]=fn},caches,fetch:network,URL,Request,Response,Headers,Promise});
  const lifecycle=async type=>{let pending;handlers[type]({waitUntil:p=>pending=p});await pending;};
  const fetchEvent=(url,mode='navigate',method='GET')=>{let response;handlers.fetch({request:{url,mode,method},respondWith:p=>response=p});return response;};
  return {stores,calls,old,lifecycle,fetchEvent,setOffline:()=>{offline=true;}};
}
test('only generic public fallback is cached, scoped cleanup',async()=>{
  const h=harness();await h.lifecycle('install');await h.lifecycle('activate');
  assert(!h.stores.has(h.old));assert(h.stores.has('other-app'));
  const store=[...h.stores].find(([name])=>name.startsWith(`limba-offline:${scope}:`))[1];
  assert.deepEqual([...store.keys()].sort(),[scope+'offline.css',scope+'offline.html']);
  assert.equal(await (await h.fetchEvent(scope)).text(),'LIVE');
  assert.equal((await h.fetchEvent(scope+'missing')).status,404);
  for(const [url,mode,method] of [[scope+'config.js','cors','GET'],[scope+'vehicle.png','no-cors','GET'],[scope+'private','cors','POST'],['https://firestore.googleapis.com/data','cors','GET'],['https://example.test/other','navigate','GET']]) assert.equal(h.fetchEvent(url,mode,method),undefined);
  h.setOffline();const fallback=await h.fetchEvent(scope+'inserat/test');assert.equal(fallback.status,503);assert.equal(await fallback.text(),`<link href="${scope}offline.css">OFFLINE`);
  assert.equal(await (await h.fetchEvent(scope+'offline.css','no-cors')).text(),'body{}');
  assert.deepEqual([...store.keys()].sort(),[scope+'offline.css',scope+'offline.html']);
});
test('manifest uses relative scope and genuine existing icons',()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'));
 assert.equal(manifest.start_url,'./');assert.equal(manifest.scope,'./');assert.equal(manifest.display,'standalone');
 for(const icon of manifest.icons){const data=fs.readFileSync(path.join(root,icon.src));const [w,h]=icon.sizes.split('x').map(Number);assert.equal(data.readUInt32BE(16),w);assert.equal(data.readUInt32BE(20),h);}
});
