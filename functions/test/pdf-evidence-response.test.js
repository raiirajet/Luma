const test=require('node:test'),assert=require('node:assert/strict');
const sharp=require('sharp');
const {validateRasterResponse,MAX_RESPONSE}=require('../pdf-evidence-response');
const hash='a'.repeat(64);
const jpg=async(w=300,h=400)=>sharp({create:{width:w,height:h,channels:3,background:'blue'}}).withMetadata().jpeg().toBuffer();
const envelope=(pages,extra={})=>Buffer.from(JSON.stringify({version:1,inputSha256:hash,mime:'image/jpeg',pages,...extra}));
test('receiver independently decodes 1–3 bounded pages, strips metadata and rejects mismatched source',async()=>{
 const img=await jpg(),encoded=img.toString('base64'),pages=await validateRasterResponse(envelope([encoded,encoded,encoded]),hash);
 assert.equal(pages.length,3);
 for(const page of pages){const m=await sharp(page).metadata();assert.equal(m.format,'jpeg');assert.equal(m.exif,undefined);page.fill(0);}
 await assert.rejects(validateRasterResponse(envelope([encoded]),'b'.repeat(64)),/rejected/);
 for(const body of [envelope([]),envelope(Array(4).fill(encoded)),envelope([encoded],{version:2}),
  envelope([encoded],{unknown:'x'}),envelope([encoded],{mime:'application/pdf'}),Buffer.alloc(MAX_RESPONSE+1),
  Buffer.from('invalid json'),envelope([encoded+' ']),envelope([Buffer.from([255,216,255,1,255,217]).toString('base64')]),
  envelope([(await jpg(1401,1)).toString('base64')]),envelope([encoded,Buffer.from('%PDF-1.4').toString('base64')])])
  await assert.rejects(validateRasterResponse(body,hash),/rejected/);
});
