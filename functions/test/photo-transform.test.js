const assert=require('node:assert/strict');
const {test}=require('node:test');
const {Readable}=require('node:stream');
const sharp=require('sharp');
const {replacementFields,transformStoredPhoto,photoReplacementHandlers}=require('../listing-photo-replacement');
test('remote rotation and crop use bounded generation-pinned bytes without copied metadata',async()=>{
 const bytes=await sharp({create:{width:600,height:800,channels:3,background:'red'}}).jpeg().toBuffer();
 const path='listings/owner/car/clean-0.jpg',seen=[];
 const bucket={file:(p,options)=>{assert.equal(p,path);seen.push(options);return options?{createReadStream:()=>Readable.from([Buffer.from(bytes)])}:{getMetadata:async()=>[{size:String(bytes.length),contentType:'image/jpeg',generation:'12345'}]};}};
 for(const [op,w,h] of [['rotate',800,600],['crop',600,450]]){
  const out=await transformStoredPhoto(bucket,path,op);
  const info=await sharp(out).metadata();
  assert.equal(info.width,w);assert.equal(info.height,h);assert.equal(info.exif,undefined);
 }
 assert.deepEqual(seen.filter(Boolean),[{generation:'12345'},{generation:'12345'}]);
 const oversized={file:()=>({getMetadata:async()=>[{size:String(5*1024*1024),generation:'1',contentType:'image/jpeg'}]})};
 await assert.rejects(transformStoredPhoto(oversized,path,'rotate'),{code:'failed-precondition'});
});
test('remote transforms retain slot and caption, reject stale expected image list',()=>{
 const listing={image:'a',images:['a','b'],photoDetails:{0:{kind:'damage',note:'Scratch'},1:{kind:'other'}}};
 assert.deepEqual(replacementFields(listing,['a','b'],0,'c','rotate'),{image:'c',images:['c','b'],photoDetails:listing.photoDetails});
 assert.throws(()=>replacementFields(listing,['b','a'],0,'c','crop'),{code:'aborted'});
 assert.throws(()=>replacementFields(listing,['a','b'],2,'c','rotate'),{code:'invalid-argument'});
});

test('free remote crop honors four independent margins and rejects invalid rectangles',async()=>{
 const {remoteCropBounds}=require('../listing-photo-replacement');
 assert.deepEqual(remoteCropBounds(600,800,[10,25,20,15]),{left:60,top:200,width:420,height:480});
 for(const invalid of [[50,0,50,0],[0,96,0,0],[0,0,0],[0,0,0,0.5],[-1,0,0,0],[0,0,0,101],[0,0,0,'1'],null])assert.throws(()=>remoteCropBounds(600,800,invalid),{code:'invalid-argument'});
 const bytes=await sharp({create:{width:600,height:800,channels:3,background:'red'}}).jpeg().toBuffer();
 const bucket={file:(_path,opts)=>opts?{createReadStream:()=>Readable.from([Buffer.from(bytes)])}:{getMetadata:async()=>[{size:String(bytes.length),contentType:'image/jpeg',generation:'1'}]}};
 const result=await transformStoredPhoto(bucket,'listings/owner/car/clean-0.jpg','freeCrop',undefined,[10,25,20,15]);
 const info=await sharp(result).metadata();assert.equal(info.width,420);assert.equal(info.height,480);assert.equal(info.exif,undefined);
});
