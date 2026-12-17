// Receiver boundary for an isolated rasterizer response. No callable, transport,
// PDF parser, credentials or production activation. A matching hash binds the
// response to the requested bytes; it does not authenticate a worker.
const sharp=require('sharp');
const {boundedJpeg}=require('./private-evidence-format');
const MAX_RESPONSE=1700000,MAX_PAGE=400*1024,MAX_EDGE=1400;
function rejected(){return new Error('PDF raster response rejected.');}
async function validateRasterResponse(response,expectedHash){
 if(!Buffer.isBuffer(response)||!response.length||response.length>MAX_RESPONSE||
  typeof expectedHash!=='string'||!/^[a-f0-9]{64}$/.test(expectedHash))throw rejected();
 let parsed;
 try{parsed=JSON.parse(response.toString('utf8'));}catch{throw rejected();}
 if(!parsed||Array.isArray(parsed)||Object.keys(parsed).sort().join(',')!=='inputSha256,mime,pages,version'||
  parsed.version!==1||parsed.inputSha256!==expectedHash||parsed.mime!=='image/jpeg'||
  !Array.isArray(parsed.pages)||parsed.pages.length<1||parsed.pages.length>3)throw rejected();
 const result=[];
 try{
  for(const encoded of parsed.pages){
   if(typeof encoded!=='string'||encoded.length>4*Math.ceil(MAX_PAGE/3))throw rejected();
   const raw=Buffer.from(encoded,'base64');
   try{
    if(raw.toString('base64')!==encoded||!boundedJpeg(raw))throw rejected();
    const image=sharp(raw,{limitInputPixels:MAX_EDGE*MAX_EDGE,failOn:'warning'});
    const m=await image.metadata();
    if(m.format!=='jpeg'||!Number.isInteger(m.width)||!Number.isInteger(m.height)||
      m.width<1||m.height<1||m.width>MAX_EDGE||m.height>MAX_EDGE||(m.pages??1)!==1)throw rejected();
    // Full independent decode and fresh encoding; discard original metadata.
    const clean=await image.rotate().flatten({background:'#fff'}).toColourspace('srgb').jpeg({quality:75}).toBuffer();
    if(!boundedJpeg(clean)){clean.fill(0);throw rejected();}
    result.push(clean);
   }finally{raw.fill(0);}
  }
  return result;
 }catch{for(const page of result)page.fill(0);throw rejected();}
}
module.exports={validateRasterResponse,MAX_RESPONSE};
