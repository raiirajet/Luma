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
