// Demo-only revocation of bearer tokens on nonpublic/orphan photos. Run with clients stopped.
// Dry run by default. Does not rewrite listing URLs or implement private client retrieval.
const {validateEnvironment}=require('./account-deletion.cjs');
const {classifyPhoto}=require('./photo-token-inventory.cjs');
const PATH=/^listings\/([A-Za-z0-9_-]{1,128})\/([A-Za-z0-9_-]{1,128})\/(?:(?:clean-)?[0-5]\.(?:jpg|png|webp)|replace-[a-f0-9-]{36}\.jpg)$/;
async function revoke({db,bucket,env=process.env,execute=false,maxPages=10}){
 const project=validateEnvironment(env);
 if(![`${project}.appspot.com`,`${project}.firebasestorage.app`].includes(bucket.name))throw Error('Require demo project bucket');
 if(!Number.isInteger(maxPages)||maxPages<1||maxPages>100)throw new Error('Invalid page limit');
 let pageToken,pages=0;const counts={eligible:0,revoked:0,skipped:0};
 do{
  const [files,next]=await bucket.getFiles({prefix:'listings/',autoPaginate:false,maxResults:100,...(pageToken?{pageToken}:{})});
  for(const file of files){
   const match=PATH.exec(file.name);if(!match){counts.skipped++;continue;}
   const [meta]=await file.getMetadata();
   const [row,hold]=await db.getAll(db.doc(`listings/${match[2]}`),db.doc(`listingModeration/${match[2]}`));
   const kind=classifyPhoto(file.name,meta,row.data(),hold.exists,bucket.name);
   if(!['nonPublicToken','orphanToken'].includes(kind)){counts.skipped++;continue;}
   counts.eligible++;
   if(execute){if(!meta.generation||!meta.metageneration)throw new Error('Missing object preconditions');await file.setMetadata({cacheControl:'private,no-store',metadata:{...meta.metadata,limbaRulePhoto:'true',firebaseStorageDownloadTokens:null}},{ifGenerationMatch:meta.generation,ifMetagenerationMatch:meta.metageneration});counts.revoked++;}
  }
  const token=next?.pageToken;if(token&&token===pageToken)throw new Error('Pagination stalled');pageToken=token;pages++;
 }while(pageToken&&pages<maxPages);
 return {demo:true,dryRun:!execute,pages,complete:!pageToken,counts};
}
async function main(){const project=validateEnvironment(process.env);const args=process.argv.slice(2);if(args.length>1||(args.length===1&&args[0]!=='--execute-demo'))throw new Error('Only --execute-demo accepted');process.env.STORAGE_EMULATOR_HOST=`http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST}`;const {initializeApp}=require('firebase-admin/app');const {getFirestore}=require('firebase-admin/firestore');const {getStorage}=require('firebase-admin/storage');const app=initializeApp({projectId:project,storageBucket:`${project}.appspot.com`});console.log(JSON.stringify(await revoke({db:getFirestore(app),bucket:getStorage(app).bucket(),execute:args.length===1}),null,2));}
if(require.main===module)main().catch(()=>{console.error('Demo token revocation failed; no production access permitted.');process.exitCode=1;});
module.exports={revoke};
