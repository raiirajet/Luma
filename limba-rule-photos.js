// Only canonical token-free listing URLs on this project's Storage bucket.
export function rulePhotoPath(url, bucket) {
  try {
    const parsed=new URL(url), prefix=`/v0/b/${bucket}/o/`;
    if(!bucket || parsed.origin!=='https://firebasestorage.googleapis.com' || parsed.username || parsed.password || parsed.hash || parsed.search!=='?alt=media' || !parsed.pathname.startsWith(prefix))return null;
    const path=decodeURIComponent(parsed.pathname.slice(prefix.length));
    return /^listings\/[A-Za-z0-9_-]{1,128}\/[A-Za-z0-9_-]{1,128}\/(?:(?:clean-)?[0-5]\.(?:jpg|png|webp)|replace-[a-f0-9-]{36}\.jpg)$/.test(path)?path:null;
  }catch{return null;}
}
// No persistent cache; invalidate on account change and revoke detached images.
export function installRulePhotoReader(context) {
  let generation=0;const entries=new Map();
  function release(img,row){if(row.blob)URL.revokeObjectURL(row.blob);entries.delete(img);}
  function reset(){generation++;for(const [img,row] of entries){if(img.getAttribute('src')===row.blob || img.getAttribute('src')===row.source)img.removeAttribute('src');release(img,row);}}
  function scan(){
    for(const [img,row] of entries){const src=img.getAttribute('src');if(!img.isConnected || (src!==row.source&&src!==row.blob))release(img,row);}
    const fb=context();if(!fb?.modules?.getBytes)return;
    for(const img of document.querySelectorAll('img[src]')){
      if(entries.has(img))continue;
      const source=img.getAttribute('src'),path=rulePhotoPath(source,fb.storage?.app?.options?.storageBucket);
      if(!path)continue;
      const row={source,blob:null};entries.set(img,row);const epoch=generation,uid=fb.auth?.currentUser?.uid;
      fb.modules.getBytes(fb.modules.ref(fb.storage,path),5*1024*1024).then(bytes=>{
        if(epoch!==generation || uid!==context()?.auth?.currentUser?.uid || !img.isConnected || entries.get(img)!==row || img.getAttribute('src')!==source)return;
        const ext=path.split('.').pop(),mime=ext==='jpg'?'image/jpeg':`image/${ext}`;
        row.blob=URL.createObjectURL(new Blob([bytes],{type:mime}));img.src=row.blob;
      }).catch(()=>{if(entries.get(img)===row && img.getAttribute('src')===source)img.removeAttribute('src');});
    }
  }
  const observer=new MutationObserver(scan);observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['src']});scan();
  return {reset,scan};
}
