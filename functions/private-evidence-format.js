// Cheap integrity check for already server-rasterized evidence, not a decoder or document authentication.
function boundedJpeg(bytes){
 return Buffer.isBuffer(bytes)&&bytes.length>=5&&bytes.length<=400*1024&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217;
}
// A single evidence document remains well below Firestore's 1 MiB limit.
const MAX_DOCUMENT_BYTES=768*1024;
function evidencePages(row){
 if(!row||typeof row!=='object')return null;
 if(row.formatVersion===2){
  if(Object.hasOwn(row,'bytes')||!Array.isArray(row.pages)||row.pages.length<1||row.pages.length>3||
   row.pageCount!==row.pages.length||!row.pages.every(boundedJpeg)||
   row.pages.reduce((n,b)=>n+b.length,0)>MAX_DOCUMENT_BYTES)return null;
  return row.pages;
 }
 if(Object.hasOwn(row,'pages')||Object.hasOwn(row,'pageCount')||Object.hasOwn(row,'formatVersion'))return null;
 return boundedJpeg(row.bytes)?[row.bytes]:null;
}
function packPages(pages){
 const row={formatVersion:2,pageCount:pages.length,pages};
 if(!evidencePages(row))throw Error('Invalid document pages.');
 return row;
}
function evidenceResponse(row,acceptMultiPage=false){
 const pages=evidencePages(row);
 if(!pages)return null;
 if(row.formatVersion===2){
  if(!acceptMultiPage)return null;
  return {mime:'image/jpeg',pageCount:pages.length,pages:pages.map(b=>b.toString('base64'))};
 }
 return {mime:'image/jpeg',base64:pages[0].toString('base64')};
}
module.exports={boundedJpeg,evidencePages,packPages,evidenceResponse,MAX_DOCUMENT_BYTES};
