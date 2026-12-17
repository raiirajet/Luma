/* Local demo only; stop all clients/workers before execution. No production credentials.
 * Rewrite complete listing references before removing bearer tokens; a retry can finish
 * an interrupted metadata update using the already canonical URL. Dry-run by default. */
const {validateEnvironment}=require('./account-deletion.cjs');
const PATH=/^listings\/([A-Za-z0-9_-]{1,128})\/([A-Za-z0-9_-]{1,128})\/(?:(?:clean-)?[0-5]\.(?:jpg|png|webp)|replace-[a-f0-9-]{36}\.jpg)$/;
function canonicalPhoto(value,bucket,uid,id){
  try {
    const url=new URL(value), prefix=`/v0/b/${bucket}/o/`;
    if(url.origin!=='https://firebasestorage.googleapis.com'||url.username||url.password||url.hash||!url.pathname.startsWith(prefix)||url.searchParams.getAll('alt').length!==1||url.searchParams.get('alt')!=='media'||url.searchParams.getAll('token').length>1||[...url.searchParams.keys()].some(k=>!['alt','token'].includes(k)))return null;
    const path=decodeURIComponent(url.pathname.slice(prefix.length)),match=PATH.exec(path);
    if(!match||match[1]!==uid||match[2]!==id)return null;
    return {path,url:`https://firebasestorage.googleapis.com${prefix}${encodeURIComponent(path)}?alt=media`};
  }catch{return null;}
}
function planListing(data,bucket,id){
  if(!Array.isArray(data?.images)||data.images.length<1||data.images.length>6||data.image!==data.images[0])throw Error('Invalid listing image set');
  const images=data.images.map(x=>canonicalPhoto(x,bucket,data.uid,id));
  if(images.some(x=>!x)||new Set(images.map(x=>x.path)).size!==images.length)throw Error('Invalid or foreign photo reference');
  return images;
}
async function migrate({db,bucket,env=process.env,execute=false,maxPages=10,after=null}){
  const project=validateEnvironment(env);
  if(![`${project}.appspot.com`,`${project}.firebasestorage.app`].includes(bucket.name))throw Error('Require demo project bucket');
  if(!Number.isInteger(maxPages)||maxPages<1||maxPages>100)throw Error('Invalid page limit');
  if(after!==null&&!/^[A-Za-z0-9_-]{1,128}$/.test(after))throw Error('Invalid continuation');
  const counts={listings:0,referencesRewritten:0,objectsChanged:0};let pages=0,cursor=after,complete=false;
  while(pages<maxPages){
    let query=db.collection('listings').orderBy('__name__').limit(50);if(cursor)query=query.startAfter(cursor);
    const rows=(await query.get()).docs;pages++;
    for(const row of rows){
      const original=row.data();if(original.category!=='vehicles')continue;
      const plan=planListing(original,bucket.name,row.id);
      const objects=[];
      // Require all files and immutable-generation preconditions before rewriting references.
      for(const entry of plan){const file=bucket.file(entry.path),[meta]=await file.getMetadata();if(!/^\d+$/.test(String(meta.generation??''))||!/^\d+$/.test(String(meta.metageneration??''))||!['image/jpeg','image/png','image/webp'].includes(meta.contentType)||meta.contentEncoding||!Number.isSafeInteger(Number(meta.size))||Number(meta.size)<1||Number(meta.size)>5*1024*1024)throw Error('Invalid object metadata or preconditions');objects.push({file,meta});}
      const images=plan.map(x=>x.url),changed=images.some((v,i)=>v!==original.images[i]);counts.listings++;
      if(changed)counts.referencesRewritten++;
      if(execute&&changed)await db.runTransaction(async tx=>{
        const fresh=(await tx.get(row.ref)).data();if(!fresh||fresh.uid!==original.uid||fresh.image!==original.image||JSON.stringify(fresh.images)!==JSON.stringify(original.images))throw Error('Concurrent listing change; retry with clients stopped');
        tx.update(row.ref,{image:images[0],images});
      });
      if(execute){const fresh=(await row.ref.get()).data();if(!fresh||fresh.uid!==original.uid||fresh.image!==images[0]||JSON.stringify(fresh.images)!==JSON.stringify(images))throw Error('Concurrent listing change; retry with clients stopped');}
      for(const {file,meta} of objects){
        if(meta.metadata?.limbaRulePhoto==='true'&&!meta.metadata?.firebaseStorageDownloadTokens&&meta.cacheControl==='private,no-store')continue;
        if(execute)await file.setMetadata({cacheControl:'private,no-store',metadata:{...meta.metadata,limbaRulePhoto:'true',firebaseStorageDownloadTokens:null}},{ifGenerationMatch:meta.generation,ifMetagenerationMatch:meta.metageneration});
        if(execute){const [verified]=await file.getMetadata();if(String(verified.generation)!==String(meta.generation)||verified.metadata?.firebaseStorageDownloadTokens||verified.metadata?.limbaRulePhoto!=='true'||verified.cacheControl!=='private,no-store')throw Error('Token revocation not confirmed');}
        counts.objectsChanged++;
      }
    }
    if(rows.length<50){complete=true;break;}
    const next=rows.at(-1).id;if(next===cursor)throw Error('Pagination stalled');cursor=next;
  }
  return {demo:true,dryRun:!execute,pages,complete,nextCursor:complete?null:cursor,counts};
}
function parseArgs(args){
  let execute=false,after=null,maxPages=10;const seen=new Set();
  for(const arg of args){
    const key=arg.split('=')[0];if(seen.has(key))throw Error('Duplicate argument');seen.add(key);
    if(arg==='--execute-demo')execute=true;
    else if(arg.startsWith('--after=')&&/^[A-Za-z0-9_-]{1,128}$/.test(arg.slice(8)))after=arg.slice(8);
    else if(arg.startsWith('--max-pages=')&&/^\d+$/.test(arg.slice(12))&&Number(arg.slice(12))>=1&&Number(arg.slice(12))<=100)maxPages=Number(arg.slice(12));
    else throw Error('Usage: migrate-demo-photo-urls.cjs [--execute-demo] [--after=ID] [--max-pages=1..100]');
  }
  return {execute,after,maxPages};
}
async function main(){
  const project=validateEnvironment(process.env), options=parseArgs(process.argv.slice(2));
  process.env.STORAGE_EMULATOR_HOST=`http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST}`;
  const {initializeApp}=require('firebase-admin/app');const {getFirestore}=require('firebase-admin/firestore');const {getStorage}=require('firebase-admin/storage');
  const app=initializeApp({projectId:project,storageBucket:`${project}.appspot.com`});
  console.log(JSON.stringify(await migrate({db:getFirestore(app),bucket:getStorage(app).bucket(),...options}),null,2));
}
if(require.main===module)main().catch(()=>{console.error('Demo photo migration failed; retry only with local clients stopped.');process.exitCode=1;});
module.exports={canonicalPhoto,planListing,migrate,parseArgs};
