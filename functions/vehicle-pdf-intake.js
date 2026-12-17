// Internal boundary only. No configured provider in production index.js.
// A future authenticated, isolated transport must be supplied by the server,
// never by the client or a URL in a document.
const {createHash}=require('node:crypto');
const {validateRasterResponse}=require('./pdf-evidence-response');
const {packPages}=require('./private-evidence-format');
const {HttpsError}=require('firebase-functions/v2/https');
function isPdf(base64){
 return typeof base64==='string'&&base64.startsWith('JVBERi0');
}
async function prepareVehiclePdf(base64,rasterize){
 if(typeof rasterize!=='function')throw new HttpsError('failed-precondition','PDF transport unavailable.');
 const invalid=()=>new HttpsError('invalid-argument','PDF evidence rejected.');
 if(typeof base64!=='string'||base64.length>4*Math.ceil(2*1024*1024/3))throw invalid();
 const raw=Buffer.from(base64,'base64');let response,pages;
 try{
  if(!raw.length||raw.length>2*1024*1024||raw.toString('base64')!==base64||raw.subarray(0,5).toString('ascii')!=='%PDF-')throw invalid();
  const hash=createHash('sha256').update(raw).digest('hex');
  response=await rasterize(raw);
  pages=await validateRasterResponse(response,hash);
  return packPages(pages);
 }catch{for(const page of pages||[])page.fill(0);throw invalid();}
 finally{raw.fill(0);if(Buffer.isBuffer(response))response.fill(0);}
}
module.exports={isPdf,prepareVehiclePdf};
