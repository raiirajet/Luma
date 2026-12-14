// Read-only inventory for demo emulators. Never emits token values, URLs or UIDs.
const { validateEnvironment } = require('./account-deletion.cjs');
const { canonicalPhoto } = require('./migrate-demo-photo-urls.cjs');
const PATH = /^listings\/([A-Za-z0-9_-]{1,128})\/([A-Za-z0-9_-]{1,128})\/(?:(?:clean-)?[0-5]\.(?:jpg|png|webp)|replace-[a-f0-9-]{36}\.jpg)$/;
function classifyPhoto(name, metadata, listing, held, bucket) {
  const path = PATH.exec(name);
  if (!path) return 'unknownPath';
  const token = metadata?.metadata?.firebaseStorageDownloadTokens;
  if (typeof token !== 'string' || !token.trim()) return 'noToken';
  if (!listing || listing.uid !== path[1]) return 'orphanToken';
  const refs=[...(Array.isArray(listing.images)?listing.images:[]),listing.image];
  if (!refs.some(url=>canonicalPhoto(url,bucket,path[1],path[2])?.path===name)) return 'orphanToken';
  return listing.status !== 'active' || held ? 'nonPublicToken' : 'activeToken';
}
async function inventory({db,bucket,env=process.env,maxPages=10}) {
  const project=validateEnvironment(env);
  if(![`${project}.appspot.com`,`${project}.firebasestorage.app`].includes(bucket.name))throw Error('Require demo project bucket');
  if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 100) throw new Error('Invalid page limit.');
  const counts={unknownPath:0,noToken:0,orphanToken:0,nonPublicToken:0,activeToken:0};
  let pageToken, pages=0;
  do {
    const [files,next]=await bucket.getFiles({prefix:'listings/',autoPaginate:false,maxResults:100,...(pageToken?{pageToken}:{})});
    for(const file of files) {
      const path=PATH.exec(file.name);let listing,held=false;
      if(path){const [row,hold]=await db.getAll(db.doc(`listings/${path[2]}`),db.doc(`listingModeration/${path[2]}`));listing=row.data();held=hold.exists;}
      const [metadata]=await file.getMetadata();
      counts[classifyPhoto(file.name,metadata,listing,held,bucket.name)]++;
    }
    const nextToken=next?.pageToken;
    if(nextToken && nextToken===pageToken) throw new Error('Storage pagination did not advance.');
    pageToken=nextToken;pages++;
  }while(pageToken && pages<maxPages);
  return {demo:true,readOnly:true,pages,complete:!pageToken,counts};
}
async function main(){
  const project=validateEnvironment(process.env);
  if(process.argv.length!==2) throw new Error('No arguments accepted; inventory is read-only.');
  process.env.STORAGE_EMULATOR_HOST=`http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST}`;
  const {initializeApp}=require('firebase-admin/app');const {getFirestore}=require('firebase-admin/firestore');const {getStorage}=require('firebase-admin/storage');
  const app=initializeApp({projectId:project,storageBucket:`${project}.appspot.com`});
  console.log(JSON.stringify(await inventory({db:getFirestore(app),bucket:getStorage(app).bucket()}),null,2));
}
if(require.main===module)main().catch(()=>{console.error('Demo inventory failed. Check local emulator setup.');process.exitCode=1;});
module.exports={classifyPhoto,inventory};
