// Demo-only revocation of bearer tokens on nonpublic/orphan photos. Run with clients stopped.
// Dry run by default. Does not rewrite listing URLs or implement private client retrieval.
const {validateEnvironment}=require('./account-deletion.cjs');
const {classifyPhoto}=require('./photo-token-inventory.cjs');
const PATH=/^listings\/([A-Za-z0-9_-]{1,128})\/([A-Za-z0-9_-]{1,128})\/(?:(?:clean-)?[0-5]\.(?:jpg|png|webp)|replace-[a-f0-9-]{36}\.jpg)$/;
async function revoke({db,bucket,env=process.env,execute=false,maxPages=10,restart=false}){
 const project=validateEnvironment(env);
 if(![`${project}.appspot.com`,`${project}.firebasestorage.app`].includes(bucket.name))throw Error('Require demo project bucket');
 if(!Number.isInteger(maxPages)||maxPages<1||maxPages>100)throw new Error('Invalid page limit');
 // Checkpoint is local to this demo project and bucket. Dry run never writes it.
 const checkpoint=db.doc('marketplaceMaintenance/demoTokenRevocation');
 let pageToken,pages=0;const counts={eligible:0,revoked:0,skipped:0};
 if(execute){const prior=(await checkpoint.get()).data();if(prior&&!restart){if(prior.bucket!==bucket.name)throw Error('Checkpoint bucket mismatch');if(prior.complete===true)return {demo:true,dryRun:false,pages:0,complete:true,counts};pageToken=prior.pageToken??undefined;}if(restart)await checkpoint.set({bucket:bucket.name,complete:false});}
 do{
  const [files,next]=await bucket.getFiles({prefix:'listings/',autoPaginate:false,maxResults:100,...(pageToken?{pageToken}:{})});
  for(const file of files){
   const match=PATH.exec(file.name);if(!match){counts.skipped++;continue;}
   const [meta]=await file.getMetadata();
   const [row,hold,grant]=await db.getAll(db.doc(`listings/${match[2]}`),db.doc(`listingModeration/${match[2]}`),db.doc(`listingUploads/${match[2]}`));
   if(grant.exists&&grant.get('used')!==true){counts.skipped++;continue;}
   if(file.name.includes('/replace-')){const jobId=file.name.split('/').at(-1).slice(8,-4);const job=await db.doc('photoReplacementJobs/'+jobId).get();if(job.exists&&job.get('state')!=='committed'){counts.skipped++;continue;}}
   const kind=classifyPhoto(file.name,meta,row.data(),hold.exists,bucket.name);
   if(!['nonPublicToken','orphanToken'].includes(kind)){counts.skipped++;continue;}
   counts.eligible++;
   if(execute){if(!/^\d+$/.test(String(meta.generation??''))||!/^\d+$/.test(String(meta.metageneration??'')))throw new Error('Missing object preconditions');await file.setMetadata({cacheControl:'private,no-store',metadata:{...meta.metadata,limbaRulePhoto:'true',firebaseStorageDownloadTokens:null}},{ifGenerationMatch:meta.generation,ifMetagenerationMatch:meta.metageneration});const [verified]=await file.getMetadata();if(String(verified.generation)!==String(meta.generation)||verified.metadata?.firebaseStorageDownloadTokens||verified.metadata?.limbaRulePhoto!=='true'||verified.cacheControl!=='private,no-store')throw Error('Token revocation not confirmed');counts.revoked++;}
  }
  const token=next?.pageToken;if(token&&token===pageToken)throw new Error('Pagination stalled');pageToken=token;pages++;
  if(execute)await checkpoint.set({bucket:bucket.name,complete:!pageToken,...(pageToken?{pageToken}:{})});
 }while(pageToken&&pages<maxPages);
 return {demo:true,dryRun:!execute,pages,complete:!pageToken,counts};
}
async function main(){const project=validateEnvironment(process.env);const args=process.argv.slice(2),execute=args.includes('--execute-demo'),restart=args.includes('--restart');if(new Set(args).size!==args.length||args.some(x=>!['--execute-demo','--restart'].includes(x))||restart&&!execute)throw new Error('Only --execute-demo [--restart] accepted');process.env.STORAGE_EMULATOR_HOST=`http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST}`;const {initializeApp}=require('firebase-admin/app');const {getFirestore}=require('firebase-admin/firestore');const {getStorage}=require('firebase-admin/storage');const app=initializeApp({projectId:project,storageBucket:`${project}.appspot.com`});console.log(JSON.stringify(await revoke({db:getFirestore(app),bucket:getStorage(app).bucket(),execute,restart}),null,2));}
if(require.main===module)main().catch(()=>{console.error('Demo token revocation failed; no production access permitted.');process.exitCode=1;});
module.exports={revoke};
