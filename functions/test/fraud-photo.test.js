const test=require('node:test'),assert=require('node:assert/strict'),{Readable}=require('node:stream');
const {photoPath,digest}=require('../fraud-photo');
const path='listings/a/car/clean-0.jpg',url='https://firebasestorage.googleapis.com/v0/b/demo/o/'+encodeURIComponent(path)+'?alt=media';
test('fingerprints only accept canonical own token-free photo paths',()=>{
 const row={uid:'a',images:[url]};assert.equal(photoPath('demo','car',row),path);
 for(const bad of [url+'&token=x',url.replace('demo','other'),url.replace('firebasestorage.googleapis.com','example.com')])assert.equal(photoPath('demo','car',{...row,images:[bad]}),null);
 assert.equal(photoPath('demo','different',row),null);assert.equal(photoPath('demo','car',{...row,uid:'b'}),null);
});
test('bounded exact byte digest pins generation and rejects incomplete data',async()=>{
 let size=3,token=false;const bucket={file:(p,opt)=>({getMetadata:async()=>[{size,generation:'123',contentType:'image/jpeg',metadata:{limbaRulePhoto:'true',...(token?{firebaseStorageDownloadTokens:'x'}:{})}}],createReadStream:()=>{assert.equal(opt.generation,'123');return Readable.from([Buffer.from('abc')]);}})};
 assert.equal(await digest(bucket,path),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
 size=4;assert.equal(await digest(bucket,path),null);size=3;token=true;assert.equal(await digest(bucket,path),null);
});

test('cross-account exact matches require current access both before and after reads',async()=>{
 const {samePhotoBytes}=require('../fraud-photo');
 const item=(uid,id)=>({id,row:{uid,images:['https://firebasestorage.googleapis.com/v0/b/demo/o/'+encodeURIComponent('listings/'+uid+'/'+id+'/clean-0.jpg')+'?alt=media']}});
 const bucket={name:'demo',file:()=>({getMetadata:async()=>[{size:3,generation:'123',contentType:'image/jpeg',metadata:{limbaRulePhoto:'true'}}],createReadStream:()=>Readable.from([Buffer.from('abc')])})};
 const subject=item('a','car'),other=item('b','car2');
 assert.equal(await samePhotoBytes(bucket,subject,[other],async()=>true),true);
 assert.equal(await samePhotoBytes(bucket,subject,[item('a','same')],async()=>true),false);
 let calls=0;assert.equal(await samePhotoBytes(bucket,subject,[other],async()=>++calls<4),false);
});

test('matches a secondary photo with bounded unique canonical paths',async()=>{
 const {samePhotoBytes,photoPaths}=require('../fraud-photo');
 const item=(uid,id)=>({id,row:{uid,images:[0,0,1,2,3].map(n=>'https://firebasestorage.googleapis.com/v0/b/demo/o/'+encodeURIComponent('listings/'+uid+'/'+id+'/clean-'+n+'.jpg')+'?alt=media')}});
 const subject=item('a','car'),other=item('b','car2');assert.equal(photoPaths('demo','car',subject.row).length,3);
 const reads=[];const bucket={name:'demo',file:(p)=>({getMetadata:async()=>[{size:3,generation:'123',contentType:'image/jpeg',metadata:{limbaRulePhoto:'true'}}],createReadStream:()=>{reads.push(p);return Readable.from([Buffer.from(p.endsWith('clean-1.jpg')?'abc':p.includes('/a/')?'aaa':'bbb')]);}})};
 assert.equal(await samePhotoBytes(bucket,subject,[other],async()=>true),true);assert(reads.some(p=>p.includes('/b/')&&p.endsWith('clean-1.jpg')));assert(reads.length<=6);
});

test('changed generation or metadata after reading invalidates digest',async()=>{
 for(const change of ['generation','metageneration','token']){
  let read=false;
  const bucket={file:()=>({getMetadata:async()=>[{size:3,generation:read&&change==='generation'?'124':'123',metageneration:read&&change==='metageneration'?'2':'1',contentType:'image/jpeg',metadata:{limbaRulePhoto:'true',...(read&&change==='token'?{firebaseStorageDownloadTokens:'x'}:{})}}],createReadStream:()=>{read=true;return Readable.from([Buffer.from('abc')]);}})};
  assert.equal(await digest(bucket,path),null);
 }
});
test('source replacement while reading candidate cannot produce stale match',async()=>{
 const {samePhotoBytes}=require('../fraud-photo');
 const item=(uid,id)=>({id,row:{uid,images:['https://firebasestorage.googleapis.com/v0/b/demo/o/'+encodeURIComponent('listings/'+uid+'/'+id+'/clean-0.jpg')+'?alt=media']}});
 let replaced=false;
 const bucket={name:'demo',file:p=>({getMetadata:async()=>[{size:3,generation:replaced&&p.includes('/a/')?'124':'123',metageneration:'1',contentType:'image/jpeg',metadata:{limbaRulePhoto:'true'}}],createReadStream:()=>{if(p.includes('/b/'))replaced=true;return Readable.from([Buffer.from('abc')]);}})};
 assert.equal(await samePhotoBytes(bucket,item('a','car'),[item('b','car2')],async()=>true),false);
});

test('visual similarity tolerates JPEG re-encoding and rotation but not flat or different images',async()=>{
 const sharp=require('sharp'),{visualSignature,visuallySimilar,photoMatch}=require('../fraud-photo');
 const w=128,h=96,raw=Buffer.alloc(w*h*3);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=x<40?35:y<30?210:120;raw.fill(v,(y*w+x)*3,(y*w+x)*3+3);}
 const a=await sharp(raw,{raw:{width:w,height:h,channels:3}}).jpeg({quality:95}).toBuffer();
 const b=await sharp(a).rotate(90).jpeg({quality:75}).toBuffer();
 const flat=await sharp({create:{width:w,height:h,channels:3,background:'#777777'}}).jpeg().toBuffer();
 const different=await sharp(raw,{raw:{width:w,height:h,channels:3}}).flop().jpeg().toBuffer();
 const sa=await visualSignature(a);assert(sa);assert(visuallySimilar(sa,await visualSignature(b)));
 assert.equal(await visualSignature(flat),null);assert.equal(visuallySimilar(sa,await visualSignature(different)),false);
 const item=(uid,id)=>({id,row:{uid,images:['https://firebasestorage.googleapis.com/v0/b/demo/o/'+encodeURIComponent('listings/'+uid+'/'+id+'/clean-0.jpg')+'?alt=media']}});
 const bucket={name:'demo',file:p=>{const bytes=p.includes('/a/')?a:b;return {getMetadata:async()=>[{size:bytes.length,generation:'123',metageneration:'1',contentType:'image/jpeg',metadata:{limbaRulePhoto:'true'}}],createReadStream:()=>Readable.from([Buffer.from(bytes)])};}};
 const subject=item('a','car'),other=item('b','car2');
 assert.equal(await photoMatch(bucket,subject,[other],async()=>true,false),null);
 assert.equal(await photoMatch(bucket,subject,[other],async()=>true,true),'similar');
 let checks=0;assert.equal(await photoMatch(bucket,subject,[other],async()=>++checks<4,true),null);
});
