import {icon} from './icons.js';
import {askAdminReason} from './limba-admin-dialog.js';
// Account-only UI. All permissions are enforced by Cloud Functions, not by this menu.
export function createPrivacyUI({state,el,modal,toast,call,openAuth,L,localComparison,clearLocalComparison,localDrive,clearLocalDrive,clearLocalPhotos,localPhotoSnapshot}) {
  const text = (de,en) => state.locale === 'de' ? de : en;
  const label = (key,de,en) => L?.(key) || text(de,en);
  const safe = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const scopes = ['account','preferences','favorites','drafts','alerts','notifications','listings','listingReports','chatReports','threads','photoUploads','photoReplacementJobs','trustAudit','trustReviewerAudit','vehiclePassEntries','vehiclePassEvidence','vehiclePassGrants','vehiclePassAudit','vehiclePassReceived','vehiclePassAccessAudit','sellerReviewsWritten','sellerReviewsReceived','sellerReviewReports'];
  const statusLabel = status => ({none:text('Kein Antrag','No request'),pending:text('Eingegangen','Submitted'),in_review:text('In Bearbeitung','Under review'),approved:text('Freigegeben – Ausführung ausstehend','Approved – execution pending'),processing:text('Wird bearbeitet','Processing'),completed:text('Abgeschlossen (Demo)','Completed (demo)')})[status] || text('Unbekannt','Unknown');
  const errorText = error => error?.details?.reason === 'recent-login-required'
    ? text('Bitte abmelden und erneut anmelden.','Please sign out and sign in again.')
    : text('Aktion fehlgeschlagen. Keine erfolgreiche Ausführung bestätigt.','Action failed. Success has not been confirmed.');
  function attach() {
    const button = el('privacyOpen');
    if (button) { button.innerHTML=icon('security')+'<span>'+safe(text('Datenschutz und Moderation','Privacy and moderation'))+'</span>'; button.onclick=open; }
  }
  function open() {
    const uid=state.user?.uid;
    if (!uid || state.user?.isPreview) return;
    modal(`<h2 id="modalTitle" data-glyph="security">${safe(text('Datenschutz und Moderation','Privacy and moderation'))}</h2>
      <p>${safe(text('Der Export umfasst Kontodaten, eigene Inserate, Einstellungen, Favoriten, Entwürfe, Suchalarme, Meldungen und selbst verfasste Chatnachrichten. Fotos werden als vorhandene Referenzen ausgegeben.','Export includes account data, own listings, preferences, favorites, drafts, search alerts, reports and your own chat messages. Photos are included as existing references.'))}</p>
      <p>${safe(text('Löschanträge werden geprüft; ein Antrag löscht das Konto noch nicht.','Deletion requests are reviewed; submitting one does not delete the account.'))}</p>
      <div class="detail-actions"><button id="privacyExport" class="primary-btn">${icon('export')}${safe(label('privacyExport','Daten als JSON exportieren','Export data as JSON'))}</button>
      <button id="privacyDelete" class="outline-btn">${icon('delete')}${safe(label('privacyRequest','Kontolöschung beantragen','Request account deletion'))}</button></div>
      <button id="privacyPhotoExport" class="outline-btn" type="button">${icon('export')}${safe(label('privacyLocalPhotoExport','Lokale Entwurfsfotos exportieren','Export local draft photos'))}</button><div id="privacyPhotoFiles" class="detail-actions"></div>
      <button id="trustOpen" class="outline-btn" type="button">${icon('trust')}Limba Trust</button><div id="trustStatus" role="status" aria-live="polite"></div>
      <button id="appealOpen" class="outline-btn" type="button">${icon('admin')}${safe(L('appealTitle'))}</button><div id="appealStatus" role="status"></div>
      <p id="privacyStatus" role="status" aria-live="polite"></p><div id="privacyAdminPanel"></div>
      <button id="privacyBack" class="outline-btn">${icon('back')}${safe(text('Zurück zum Konto','Back to account'))}</button>`);
    const status=el('privacyStatus'), exportButton=el('privacyExport'), deleteButton=el('privacyDelete');
    const current=()=>state.user?.uid===uid && status.isConnected;
    const ensure=()=>{if (!current()) throw new Error('Account changed or panel closed');};
    const say=message=>{if(current())status.textContent=message;};
    async function guardedCall(name,data={}){ensure();const result=await call(name,data);ensure();return result;}
    const appealButton=el('appealOpen'),appealPanel=el('appealStatus');
    appealButton.onclick=async()=>{
      if(!current()||appealButton.disabled)return;appealButton.disabled=true;
      try{
        const result=await guardedCall('limbaAccountAppeal',{action:'status'});
        appealPanel.replaceChildren();
        const labels={pending:'appealPending',in_review:'appealPending',rejected:'appealRejected',lifted:'appealLifted'};
        const msg=document.createElement('p');msg.textContent=[L(labels[result.appeal?.status]||'appealNone'),result.appeal?.decisionReason].filter(Boolean).join(' · ');appealPanel.append(msg);
        if(result.canSubmit===true){
          const submit=document.createElement('button');submit.type='button';submit.className='outline-btn';submit.textContent=L('appealSubmit');
          submit.onclick=async()=>{if(!current()||submit.disabled)return;const reason=await askAdminReason(L('adminDecisionReason'));if(!reason?.trim()||reason.length>500)return;submit.disabled=true;try{await guardedCall('limbaAccountAppeal',{action:'submit',reason});await appealButton.onclick();}catch(e){say(errorText(e));}finally{submit.disabled=false;}};
          appealPanel.append(submit);
        }
      }catch(e){if(current())appealPanel.textContent=errorText(e);}finally{if(current())appealButton.disabled=false;}
    };
    const trustButton=el('trustOpen'),trustPanel=el('trustStatus');
    trustButton.onclick=async()=>{
      trustButton.disabled=true;trustPanel.textContent=L('loading');
      const kinds=['email','phone','identity','company','dealer','ownership','documents'];
      const states={not_checked:'trustNotChecked',pending:'trustPending',in_review:'trustReview',confirmed:'trustConfirmed',rejected:'trustRejected',expired:'trustExpired',revoked:'trustRevoked'};
      try{
        const result=await guardedCall('getLimbaTrustStatus');
        if(!result?.checks||kinds.some(k=>!Object.hasOwn(states,result.checks[k])))throw Error('Invalid trust status');
        trustPanel.replaceChildren();
        const list=document.createElement('ul');
        for(const kind of kinds){const item=document.createElement('li');item.textContent=L('trust'+kind[0].toUpperCase()+kind.slice(1))+': '+L(states[result.checks[kind]]);list.append(item);}
        const note=document.createElement('p');note.textContent=L('trustDisclaimer');trustPanel.append(list,note);
        if(result.vehicleDocumentReviewer===true){
          const panel=document.createElement('div'),start=document.createElement('button');start.type='button';start.className='outline-btn';start.textContent=L('documentReviewTitle');trustPanel.append(start,panel);
          let epoch=0;
          const button=(key,fn)=>{const b=document.createElement('button');b.type='button';b.className='outline-btn';b.textContent=L(key);b.onclick=async()=>{if(b.disabled||!current()||!panel.isConnected)return;b.disabled=true;try{await fn();}catch{if(current()&&panel.isConnected)say(L('featureUnavailable'));}finally{b.disabled=false;}};return b;};
          async function load(cursor=null){
            const gen=++epoch;panel.replaceChildren();const page=await guardedCall('limbaVehicleDocumentReview',{action:'queue',...(cursor?{cursor}:{})});
            if(gen!==epoch||!panel.isConnected)return;
            if(!Array.isArray(page.items))throw Error('Invalid queue');
            for(const item of page.items){
              if(typeof item.entryId!=='string'||typeof item.attempt!=='string')continue;
              const labels={not_requested:'trustNotChecked',pending:'trustPending',in_review:'trustReview',reviewed:'documentReviewed',rejected:'trustRejected',expired:'trustExpired',withdrawn:'trustRevoked',revoked:'trustRevoked'};
              if(!Object.hasOwn(labels,item.status))continue;
              const section=document.createElement('section'),title=document.createElement('p');title.textContent=L(labels[item.status])+' · '+item.entryId.slice(0,8);section.append(title);
              if(item.canReassign===true)section.append(button('trustReassign',async()=>{
                const reason=window.prompt(L('trustReason'));if(!reason?.trim()||reason.length>300||!window.confirm(L('trustReassign')))return;
                await guardedCall('limbaVehicleDocumentReview',{action:'reassign',entryId:item.entryId,attempt:item.attempt,reason});if(panel.isConnected)await load(cursor);
              }));
              section.append(button(item.canRevoke===true?'trustRevoke':'trustView',async()=>{
                const viewGen=++epoch;panel.replaceChildren();
                const base={entryId:item.entryId,attempt:item.attempt};
                const revoke=item.canRevoke===true;
                if(!revoke){
                  const doc=await guardedCall('limbaVehicleDocumentReview',{action:'view',...base,acceptMultiPage:true});
                  if(viewGen!==epoch||!panel.isConnected)return;
                  const pages=Array.isArray(doc.pages)?doc.pages:[doc.base64];
                  if(doc.mime!=='image/jpeg'||pages.length<1||pages.length>3||Array.isArray(doc.pages)&&(doc.pageCount!==pages.length||doc.base64!=null)||pages.some(x=>typeof x!=='string'||!x.length||x.length>550000||!/^[A-Za-z0-9+/=]+$/.test(x))||pages.reduce((n,x)=>n+x.length,0)>1050000)throw Error('Invalid evidence');
                  const c=doc.context||{},details=document.createElement('p');details.textContent=[c.make,c.model,c.date,c.mileage==null?'':c.mileage+' km',c.vin,c.notes].filter(Boolean).join(' · ');
                  const images=pages.map((x,i)=>{const img=document.createElement('img');img.src='data:image/jpeg;base64,'+x;img.alt=L('passEvidence')+' '+(i+1)+'/'+pages.length;img.style.maxWidth='100%';return img;});
                  await Promise.all(images.map(img=>img.decode()));if(viewGen!==epoch||!panel.isConnected||!current())return;
                  panel.append(details,...images);
                }
                const note=document.createElement('p');note.textContent=L('documentReviewNote');panel.append(note);
                const reason=document.createElement('input');reason.maxLength=300;reason.placeholder=L('trustReason');reason.setAttribute('aria-label',L('trustReason'));panel.append(reason);
                const check=document.createElement('input');check.type='checkbox';
                if(!revoke){const label=document.createElement('label');label.append(check,document.createTextNode(L('trustAttest')));panel.append(label);}
                let acting=false;
                async function decide(decision){
                  if(acting||!reason.value.trim()||viewGen!==epoch||!panel.isConnected||decision==='reviewed'&&!check.checked)return;
                  acting=true;try{
                    await guardedCall('limbaVehicleDocumentReview',{action:revoke?'revoke':'decide',...base,reason:reason.value,...(revoke?{}:{decision,checksCompleted:check.checked})});
                    if(viewGen===epoch&&panel.isConnected)await load(cursor);
                  }finally{acting=false;}
                }
                panel.append(button(revoke?'trustRevoke':'documentReviewed',()=>decide(revoke?'revoked':'reviewed')));
                if(!revoke)panel.append(button('trustRejected',()=>decide('rejected')));
                panel.append(button('trustQueue',()=>load(cursor)));
              }));panel.append(section);
            }
            if(page.next)panel.append(button('trustNext',()=>load(page.next)));
            if(!page.items.length&&!page.next)panel.textContent=L('adminEmpty');
          }
          start.onclick=async()=>{if(start.disabled)return;start.disabled=true;try{await load();}catch{if(current())say(L('featureUnavailable'));}finally{start.disabled=false;}};
        }
        if(result.reviewEnabled===true){
          const makeButton=(key,fn)=>{const button=document.createElement('button');button.type='button';button.className='outline-btn';button.textContent=L(key);button.onclick=fn;return button;};
          const controls=document.createElement('div');controls.className='form-stack';
          for(const kind of ['identity','company']){
            const group=document.createElement('div'),title=document.createElement('p');title.textContent=L('trust'+kind[0].toUpperCase()+kind.slice(1));group.append(title);
            if(['pending','in_review','confirmed'].includes(result.checks[kind])){
              group.append(makeButton('trustWithdraw',async()=>{if(!window.confirm(L('trustWithdraw')))return;try{await guardedCall('limbaTrustReview',{action:'withdraw',kind});await trustButton.onclick();}catch{if(current())say(L('featureUnavailable'));}}));
            }else{
              const input=document.createElement('input');input.type='file';input.accept='image/jpeg';input.setAttribute('aria-label',title.textContent+' · JPEG');group.append(input);
              const submit=makeButton('trustSubmit',async()=>{
                const file=input.files?.[0];if(!file||file.type!=='image/jpeg'||file.size<1||file.size>2*1024*1024){say(L('trustConsent'));return;}
                if(!window.confirm(L('trustConsent')))return;submit.disabled=true;
                try{
                  const value=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(file);});
                  ensure();if(!value.startsWith('data:image/jpeg;base64,'))throw Error('Invalid file');
                  await guardedCall('limbaTrustReview',{action:'submit',kind,consent:true,base64:value.split(',')[1]});input.value='';await trustButton.onclick();
                }catch{if(current())say(L('featureUnavailable'));}finally{if(current())submit.disabled=false;}
              });group.append(submit);
            }
            controls.append(group);
          }
          if(result.canReview===true){
            const queuePanel=document.createElement('div');controls.append(makeButton('trustQueue',()=>void loadQueue()),queuePanel);
            let revision=0;
            async function loadQueue(cursor=null){
              const currentRevision=++revision;queuePanel.replaceChildren();
              try{
                const page=await guardedCall('limbaTrustReview',{action:'queue',...(cursor?{cursor}:{})});
                if(currentRevision!==revision||!queuePanel.isConnected)return;
                if(!Array.isArray(page.items))throw Error('Invalid review list');
                for(const item of page.items){
                  if(!['identity','company'].includes(item.kind)||!Object.hasOwn(states,item.status))continue;
                  const section=document.createElement('section'),heading=document.createElement('p');heading.textContent=L('trust'+item.kind[0].toUpperCase()+item.kind.slice(1))+': '+L(states[item.status]);section.append(heading);
                  const reason=document.createElement('input');reason.maxLength=300;reason.placeholder=L('trustReason');reason.setAttribute('aria-label',L('trustReason'));
                  let acting=false;
                  const action=async(op,decision,checksCompleted=false)=>{
                    if(acting||!reason.value.trim()||!current()||!queuePanel.isConnected)return;
                    acting=true;const actionRevision=revision;
                    try{
                      await guardedCall('limbaTrustReview',{action:op,caseId:item.id,attempt:item.attempt,reason:reason.value,...(op==='reassign'?{}:{decision}),...(op==='decide'?{checksCompleted}:{})});
                      if(actionRevision===revision&&queuePanel.isConnected)await loadQueue(cursor);
                    }catch{if(current()&&actionRevision===revision)say(L('featureUnavailable'));}
                    finally{acting=false;}
                  };
                  if(item.reassignCandidate===true){
                    section.append(reason,makeButton('trustReassign',()=>{
                      if(reason.value.trim()&&window.confirm(L('trustReassign')))void action('reassign');
                    }));
                  }
                  if(item.canRevoke===true){section.append(reason,makeButton('trustRevoke',()=>void action('revoke','revoked')));}
                  else{
                    section.append(makeButton('trustView',async()=>{
                      const viewRevision=++revision;queuePanel.replaceChildren();
                      try{
                        const evidence=await guardedCall('limbaTrustReview',{action:'view',caseId:item.id,attempt:item.attempt});
                        if(viewRevision!==revision||!queuePanel.isConnected)return;
                        if(evidence.mime!=='image/jpeg'||typeof evidence.base64!=='string'||evidence.base64.length>550000||!/^[A-Za-z0-9+/=]+$/.test(evidence.base64))throw Error('Invalid evidence');
                        const img=document.createElement('img');img.src='data:image/jpeg;base64,'+evidence.base64;img.alt=L('trust'+item.kind[0].toUpperCase()+item.kind.slice(1));img.style.maxWidth='100%';
                        const attestation=document.createElement('label'),check=document.createElement('input');check.type='checkbox';attestation.append(check,document.createTextNode(L('trustAttest')));
                        const confirm=makeButton('trustConfirmed',()=>{if(check.checked)void action('decide','confirmed',true);});confirm.disabled=true;check.onchange=()=>{confirm.disabled=!check.checked;};
                        queuePanel.append(img,reason,attestation,confirm,makeButton('trustRejected',()=>void action('decide','rejected',false)),makeButton('trustQueue',()=>void loadQueue(cursor)));
                      }catch{if(current())say(L('featureUnavailable'));}
                    }));
                  }
                  queuePanel.append(section);
                }
                if(page.next)queuePanel.append(makeButton('trustNext',()=>void loadQueue(page.next)));
                if(!page.items.length&&!page.next)queuePanel.textContent=L('adminEmpty');
              }catch{if(current())say(L('featureUnavailable'));}
            }
          }
          trustPanel.append(controls);
        }
      }catch{if(current())trustPanel.textContent=L('featureUnavailable');}
      finally{if(current())trustButton.disabled=false;}
    };
    const photoButton=el('privacyPhotoExport'),photoFiles=el('privacyPhotoFiles');
    let photoEpoch=0;
    photoButton.hidden=!localPhotoSnapshot;
    photoButton.onclick=async()=>{
      if(!current())return;
      const epoch=++photoEpoch;photoButton.disabled=true;photoFiles.replaceChildren();
      try{
        const snapshot=await localPhotoSnapshot(uid);ensure();if(epoch!==photoEpoch)return;
        if(!snapshot){say(label('draftPhotoMissing','Keine gespeicherten Entwurfsfotos','No saved draft photos'));return;}
        const {draftId,savedAt}=snapshot;
        snapshot.photos.forEach((_,index)=>{
          const button=document.createElement('button');button.type='button';button.className='outline-btn';
          button.textContent=L('photoNumber')+' '+(index+1)+' · JPEG';
          button.onclick=async()=>{
            button.disabled=true;
            try{
              ensure();if(epoch!==photoEpoch)return;const fresh=await localPhotoSnapshot(uid);ensure();if(epoch!==photoEpoch)return;
              if(!fresh||fresh.draftId!==draftId||fresh.savedAt!==savedAt||!fresh.photos[index])throw Error('Photo snapshot changed');
              const url=URL.createObjectURL(fresh.photos[index]);const a=document.createElement('a');a.href=url;a.download='limba-draft-photo-'+(index+1)+'.jpg';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
            }catch(error){say(errorText(error));}finally{if(current())button.disabled=false;}
          };photoFiles.append(button);
        });
      }catch(error){say(errorText(error));}finally{if(current()&&epoch===photoEpoch)photoButton.disabled=false;}
    };
    let exportBytes=0,exportRequests=0;
    async function collect(scope,entityId){
      const rows=[];let cursor=null;const seen=new Set();
      do {
        if(++exportRequests>10000)throw new Error('Export request limit reached');
        const result=await guardedCall('exportPersonalData',{scope,cursor,...(entityId?{[scope==='listingHistory'?'listingId':'threadId']:entityId}:{})});
        if(!Array.isArray(result?.items))throw new Error('Invalid export response');
        exportBytes+=new Blob([JSON.stringify(result.items)]).size;
        if(exportBytes>25*1024*1024)throw new Error('Export exceeds client memory limit');
        rows.push(...result.items);cursor=result.next;
        if(cursor!==null && (typeof cursor!=='string'||!cursor||seen.has(cursor)||seen.size>=1000))throw new Error('Export pagination incomplete');
        if(cursor)seen.add(cursor);
      }while(cursor);
      return rows;
    }
    exportButton.onclick=async()=>{
      exportButton.disabled=true;deleteButton.disabled=true;
      try {
        say(text('Export wird erstellt …','Preparing export …'));
        exportBytes=0;exportRequests=0;const data={};for(const scope of scopes)data[scope]=await collect(scope);
        data.priceHistory=[];for(const listing of data.listings)data.priceHistory.push({listingId:listing.id,items:await collect('listingHistory',listing.id)});
        data.messages=[];for(const thread of data.threads)data.messages.push({threadId:thread.id,items:await collect('messages',thread.id)});
        ensure();
        data.localComparisonIds=localComparison?.(uid)||[];
        if(localDrive)data.localDrivePreferences=localDrive(uid);
        if(localPhotoSnapshot){
          try{const local=await localPhotoSnapshot(uid);ensure();data.localDraftPhotoSnapshot=local?{draftId:local.draftId,savedAt:local.savedAt,expiresAt:local.expiresAt,photoCount:local.photos.length,photosIncluded:false}:null;}
          catch(error){ensure();data.localDraftPhotoSnapshot={status:'unavailable',photosIncluded:false};}
        }
        const blob=new Blob([JSON.stringify({schemaVersion:1,exportedAt:new Date().toISOString(),data},null,2)],{type:'application/json'});
        if(blob.size>25*1024*1024)throw new Error('Export exceeds client memory limit');
        const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='limba-personal-data.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
        say(text('Export erstellt. Datei sicher aufbewahren.','Export created. Keep the file safe.'));
      }catch(error){say(errorText(error));}finally{if(current()){exportButton.disabled=false;deleteButton.disabled=false;}}
    };
    deleteButton.onclick=async()=>{
      if(!window.confirm(text('Möchtest du einen Löschantrag einreichen? Das Konto wird dadurch noch nicht gelöscht.','Submit an account deletion request? This does not delete your account yet.')))return;
      photoEpoch++;photoFiles.replaceChildren();photoButton.disabled=true;
      exportButton.disabled=true;deleteButton.disabled=true;
      try{const result=await guardedCall('requestAccountDeletion',{confirm:'DELETE_ACCOUNT'});if(['pending','in_review','approved','processing','completed'].includes(result.status)){clearLocalComparison?.(uid);clearLocalDrive?.(uid);await clearLocalPhotos?.(uid);if(current())photoFiles.replaceChildren();}say(statusLabel(result.status));}
      catch(error){say(errorText(error));}finally{if(current()){exportButton.disabled=false;deleteButton.disabled=false;photoButton.disabled=false;}}
    };
    el('privacyBack').onclick=openAuth;
    void guardedCall('getDeletionStatus').then(result=>say(statusLabel(result.status))).catch(error=>say(errorText(error)));
    void guardedCall('getPrivacyRoles').then(roles=>{if(current())adminPanel(roles,uid,guardedCall,say);}).catch(()=>{});
  }
  function adminPanel(roles,uid,call,say){
    if(!roles?.moderator&&!roles?.privacyAdmin&&!roles?.dealerAdmin)return;
    const panel=el('privacyAdminPanel');
    panel.innerHTML=`<div class="admin-hero"><div><p class="admin-eyebrow">LIMBA ADMIN</p><h3>${safe(label('adminConsole','Administration','Administration'))}</h3><p class="admin-subtitle">${safe(text('Übersicht, Moderation, Händler und System an einem Ort.','Overview, moderation, dealers and system in one place.'))}</p></div><div class="admin-roles">${roles.moderator?`<span>${safe(text('Moderator','Moderator'))}</span>`:''}${roles.privacyAdmin?`<span>Privacy Admin</span>`:''}${roles.dealerAdmin?`<span>Dealer Admin</span>`:''}</div></div><div class="admin-kpis"><div class="admin-kpi admin-kpi-alert"><strong id="adminKpiOpen">–</strong><span>${safe(text('Offene Fälle','Open cases'))}</span></div><div class="admin-kpi"><strong id="adminKpiQueues">–</strong><span>${safe(text('Warteschlangen','Queues'))}</span></div><div class="admin-kpi"><strong id="adminKpiRoles">${[roles.moderator,roles.privacyAdmin,roles.dealerAdmin].filter(Boolean).length}</strong><span>${safe(text('Aktive Rollen','Active roles'))}</span></div><div class="admin-kpi admin-kpi-ok"><strong>${safe(text('Bereit','Ready'))}</strong><span>${safe(text('Admin-Status','Admin status'))}</span></div></div><h4 class="admin-section-title">${safe(text('Was braucht Aufmerksamkeit?','What needs attention?'))}</h4><div class="detail-actions admin-queues" role="group" aria-label="Admin">${roles.privacyAdmin?`<button class="outline-btn" data-queue="deletion">${safe(text('Löschanträge','Deletion requests'))}</button>`:''}${roles.moderator?`<button class="outline-btn" data-queue="listingReports">${safe(label('adminListingReports','Inseratmeldungen','Listing reports'))}</button><button class="outline-btn" data-queue="chatReports">${safe(label('adminChatReports','Chatmeldungen','Chat reports'))}</button>`:''}${roles.dealerAdmin?`<button class="outline-btn" data-queue="dealers">${safe(label('dealerReview','Händlerverwaltung','Dealer review'))}</button><button class="outline-btn" data-queue="packages">${icon('dealer')}${safe(L('dealerPackages'))}</button><button class="outline-btn" data-queue="packageAssignments">${icon('dealer')}${safe(L('dealerPackageAssignments'))}</button>`:''}${roles.moderator?`<button class="outline-btn" data-queue="accounts">${safe(label('adminAccounts','Benutzerkonten','User accounts'))}</button><button class="outline-btn" data-queue="restrictions">${safe(label('adminRestrictions','Kontosperren','Account restrictions'))}</button><button class="outline-btn" data-queue="accountAppeals">${icon('admin')}${safe(L('appealTitle'))}</button><button class="outline-btn" data-review-queue="reviews">${icon('trust')}${safe(L('sellerReviewTitle'))}</button><button class="outline-btn" data-review-queue="reports">${icon('security')}${safe(L('sellerReviewReports'))}</button>`:''}<button class="outline-btn" data-queue="audit">${safe(label('adminAudit','Auditprotokoll','Audit log'))}</button></div>${roles.moderator?`<form id="privacyLookup" class="form-stack"><label>${safe(label('adminAccountId','Konto-ID','Account ID'))}<input name="uid" required maxlength="128"></label><button class="outline-btn">${safe(label('adminAccountLookup','Konto suchen','Look up account'))}</button><p role="status"></p></form>`:''}<label class="admin-case-filter"><span>${safe(text('Fälle filtern','Filter cases'))}</span><input id="adminCaseFilter" type="search" maxlength="120" placeholder="${safe(text('Konto, Inserat, Risiko …','Account, listing, risk …'))}"></label><div id="privacyCases" class="admin-cases"></div>${roles.moderator?`<form id="privacyRestriction" class="form-stack"><label>${safe(label('adminAccountId','Konto-ID','Account ID'))}<input name="uid" required maxlength="128"></label><label>${safe(text('Aktion','Action'))}<select name="active"><option value="true">${safe(label('adminRestrict','Schreibsperre','Restrict writes'))}</option><option value="false">${safe(label('adminLift','Sperre aufheben','Lift restriction'))}</option></select></label><label>${safe(text('Begründung','Reason'))}<input name="reason" required maxlength="500"></label><button class="outline-btn">${safe(text('Vorschlagen / zweitprüfen','Propose / second approval'))}</button></form>`:''}`;
    let generation=0;
    panel.classList.add('admin-dashboard');
    const queueButtons=[...panel.querySelectorAll('[data-queue],[data-review-queue]')];
    const queueCounts=new Map();
    const updateAdminKpis=()=>{const open=el('adminKpiOpen');if(open)open.textContent=queueCounts.size?String([...queueCounts.values()].reduce((sum,value)=>sum+value,0)):'–';const queues=el('adminKpiQueues');if(queues)queues.textContent=String(queueButtons.length);};
    const setQueueCount=(queue,count,more=false)=>{queueCounts.set(queue,count);const button=queueButtons.find(item=>(item.dataset.queue||item.dataset.reviewQueue)===queue);const badge=button?.querySelector('.admin-count');if(badge){badge.textContent=String(count)+(more?'+':'');badge.classList.toggle('is-alert',count>0);}updateAdminKpis();};
    const setActiveQueue=queue=>{queueButtons.forEach(button=>{const active=(button.dataset.queue||button.dataset.reviewQueue)===queue;button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));});};
    queueButtons.forEach(button=>{button.classList.add('admin-queue-card');button.setAttribute('aria-pressed','false');const badge=document.createElement('span');badge.className='admin-count';badge.textContent='–';button.append(badge);});
    updateAdminKpis();
    const caseFilter=el('adminCaseFilter');
    if(caseFilter)caseFilter.addEventListener('input',()=>{const query=caseFilter.value.trim().toLocaleLowerCase();panel.querySelectorAll('#privacyCases>section').forEach(row=>{row.hidden=Boolean(query)&&!row.textContent.toLocaleLowerCase().includes(query);});});
    void Promise.allSettled(queueButtons.map(async button=>{const queue=button.dataset.queue||button.dataset.reviewQueue;try{const result=button.dataset.reviewQueue?await call('limbaSellerReview',{action:'queue',queue}):await call('listAdminCases',{queue,cursor:null});if(panel.isConnected&&Array.isArray(result?.items))setQueueCount(queue,result.items.length,Boolean(result.next));}catch{/* count stays unknown; queue itself remains available */}}));
    async function load(queue,cursor=null){
      setActiveQueue(queue);const mine=++generation, list=el('privacyCases');list.replaceChildren();
      try{
        const result=await call('listAdminCases',{queue,cursor});if(mine!==generation||!list.isConnected)return;setQueueCount(queue,result.items.length,Boolean(result.next));
        if(!result.items.length)list.textContent=label('adminEmpty','Keine Einträge','No entries');
        for(const item of result.items){
          const row=document.createElement('section');row.className='form-stack admin-case-card';const caption=document.createElement('p');caption.className='admin-case-caption';
          const data=item.data;
          const yesNo=(v)=>v?'✓':'–';
          caption.textContent=queue==='audit'?[data.actor,data.action,data.target,data.reason,data.createdAt?.seconds!=null?new Date(data.createdAt.seconds*1000).toLocaleString():null].filter(Boolean).join(' · '):queue==='accounts'?[item.id,...[['adminAccountVerified',data.emailVerified],['adminAccountDisabled',data.disabled],['adminAccountRestricted',data.restricted],['adminDeletionLock',data.deletion]].map(([key,value])=>`${L?.(key)||key}: ${yesNo(value)}`),`${L?.('adminDealerStatus')||text('Händlerstatus','Dealer status')}: ${data.dealerStatus??'–'}`].join(' · '):queue==='restrictions'?[item.id,`${L?.('adminAccountRestricted')||text('Schreibsperre','Write restriction')}: ${yesNo(data.active)}`,`${L?.('adminDeletionLock')||text('Löschsperre','Deletion lock')}: ${yesNo(data.deletion)}`,data.proposal?L?.('adminPendingDecision')||text('Freigabe ausstehend','Approval pending'):null].filter(Boolean).join(' · '):[item.id,data.companyName,data.name,data.packageId,data.expiresAt?new Date(data.expiresAt).toLocaleDateString():null,queue==='packages'?(data.active?'✓':'–'):null,data.revocationProposalId?L?.('adminPendingDecision'):null,data.status==='revoked'?L?.('dealerRevoked'):data.status||data.reviewStatus||text('Offen','Open'),data.listingId,data.threadId,data.reporterUid,data.reason].filter(Boolean).join(' · ');row.append(caption);
          if(Array.isArray(data.riskHints)&&data.riskHints.length){const p=document.createElement('p');p.className='helper';const allowed=new Set(["riskLowPrice","riskPriceChange","riskDuplicateListing","riskSamePhoto","riskPayment","riskLink","riskSpam","riskSameBytes","riskVisualPhoto","riskUploadBurst","riskListingBurst","riskCrossAccountDuplicate","riskListedDomain"]);const hints=data.riskHints.filter(k=>allowed.has(k));if(hints.length){p.textContent=L('riskNotice')+': '+hints.map(k=>L(k)).join(' · ');row.append(p);}}
          if(queue==='accountAppeals'&&['pending','in_review'].includes(data.status)){
            for(const [key,name,fields] of [['appealReject','limbaAccountAppeal',{action:'reject',uid:item.id,generation:data.generation}],['adminLift','limbaAccountAppeal',{action:'accept',uid:item.id,generation:data.generation}]]){const b=document.createElement('button');b.type='button';b.className='outline-btn';b.textContent=L(key);b.onclick=async()=>{if(mine!==generation||b.disabled)return;const reason=await askAdminReason(L('adminDecisionReason'));if(!reason?.trim())return;b.disabled=true;try{await call(name,{...fields,reason});if(mine===generation)await load(queue,cursor);}catch(e){say(errorText(e));b.disabled=false;}};row.append(b);}
          }
          const actions=queue==='accountAppeals'?[]:queue==='packages'?(data.active?['retirePackage']:[]):queue==='packageAssignments'?['removePackage']:queue==='audit'||queue==='restrictions'||queue==='accounts'?[]:queue==='dealers'?(item.id===uid?[]:data.status==='pending'?['dealerApprove','dealerReject']:data.status==='approved'?['dealerRevoke']:[]):queue==='deletion'?(item.data.status==='pending'?['review']:item.data.status==='in_review'?['approve']:[]):(!item.data.reviewStatus?(queue==='listingReports'?['hold','dismiss']:['dismiss']):(queue==='listingReports'&&item.data.reviewStatus==='held'?['release']:[]));
          for(const action of actions){
            const button=document.createElement('button');button.className='outline-btn';button.type='button';button.textContent=({review:label('adminReview','Prüfung beginnen','Start review'),approve:label('adminSecondApproval','Zweite Freigabe','Second approval'),hold:label('adminHold','Inserat sperren','Hold listing'),dismiss:label('adminDismiss','Meldung abweisen','Dismiss report'),release:label('adminRelease','Inseratsperre aufheben','Release listing hold'),dealerApprove:L?.('dealerApprove')||text('Händler freigeben','Approve dealer'),dealerReject:L?.('dealerReject')||text('Händler ablehnen','Reject dealer'),retirePackage:L('dealerPackageRetire'),removePackage:L('dealerPackageRemove'),dealerRevoke:data.revocationProposalId?label('adminSecondApproval','Zweite Freigabe','Second approval'):label('dealerRevoke','Händlerfreigabe widerrufen','Revoke dealer approval')})[action];
            button.onclick=async()=>{let reason='';if(action==='approve'&&!window.confirm(text('Löschantrag zweitprüfen? Die Ausführung erfolgt separat.','Approve deletion request? Execution is separate.')))return;if(!['review','approve'].includes(action)){reason=await askAdminReason(L?.('adminDecisionReason')||text('Begründung der Entscheidung','Reason for decision'))||'';if(!reason.trim())return;}button.disabled=true;try{const outcome=await (action==='retirePackage'?call('saveDealerPackage',{packageId:item.id,active:false,reason}):action==='removePackage'?call('assignDealerPackage',{uid:item.id,remove:true,reason}):action==='dealerRevoke'?call('revokeDealer',{uid:item.id,reason,...(data.revocationProposalId?{proposalId:data.revocationProposalId}:{})}):action==='dealerApprove'||action==='dealerReject'?call('reviewDealer',{uid:item.id,decision:action==='dealerApprove'?'approved':'rejected',reason}):action==='review'?call('reviewDeletion',{uid:item.id}):action==='approve'?call('approveDeletion',{uid:item.id}):action==='release'?call('releaseListingHold',{listingId:item.data.listingId,reason}):call('reviewReport',{queue,id:item.id,action,reason}));if(action==='dealerRevoke')say(outcome.pendingApproval?(L?.('adminPendingDecision')||'Approval pending'):(L?.('dealerRevoked')||'Dealer approval revoked'));if(mine===generation)await load(queue,cursor);}catch(error){say(errorText(error));button.disabled=false;}};row.append(button);
          }list.append(row);
        }
        if(queue==='packages'||queue==='packageAssignments'){
          const form=document.createElement('form');form.className='form-stack';
          const fields=queue==='packages'?[['packageId','dealerPackageId',128],['name','dealerPackageName',80]]:[['uid','adminAccountId',128],['packageId','dealerPackageId',128],['durationDays','dealerPackageDuration',3]];
          fields.push(['reason','adminDecisionReason',500]);
          for(const [name,key,max] of fields){const lab=document.createElement('label');lab.textContent=L(key)||key;const input=document.createElement('input');input.name=name;input.required=true;input.maxLength=max;if(name==='durationDays'){input.type='number';input.min='1';input.max='365';input.step='1';}lab.append(input);form.append(lab);}
          const submit=document.createElement('button');submit.className='outline-btn';submit.textContent=L(queue==='packages'?'dealerPackageCreate':'dealerPackageAssign');form.append(submit);
          form.onsubmit=async e=>{e.preventDefault();if(mine!==generation)return;const data=Object.fromEntries(new FormData(form));submit.disabled=true;try{if(queue==='packages')await call('saveDealerPackage',{...data,active:true});else await call('assignDealerPackage',{...data,durationDays:Number(data.durationDays)});if(mine===generation){say(L('adminUpdated'));await load(queue,cursor);}}catch(err){say(errorText(err));submit.disabled=false;}};list.append(form);
        }
        if(result.next){const more=document.createElement('button');more.type='button';more.className='outline-btn';more.textContent=label('adminMore','Weitere Fälle','More cases');more.onclick=()=>void load(queue,result.next);list.append(more);}
      }catch(error){say(errorText(error));}
    }
    async function reviewQueue(queue,cursor=null){
      setActiveQueue(queue);const mine=++generation,list=el('privacyCases');list.replaceChildren();
      try{
        const result=await call('limbaSellerReview',{action:'queue',queue,...(cursor?{cursor}:{})});if(mine!==generation||!list.isConnected)return;setQueueCount(queue,result.items.length,Boolean(result.next));
        if(!result.items.length)list.textContent=L('adminEmpty');
        for(const item of result.items){const row=queue==='reviews'?item:item.review,section=document.createElement('section');section.className='form-stack admin-case-card';
          const caption=document.createElement('p');caption.className='admin-case-caption';caption.textContent=[L('sellerReviewCommunication'),row.rating+'/5',row.text,row.reply?L('sellerReviewReply')+': '+row.reply:null,item.reason].filter(Boolean).join(' · ');section.append(caption);
          if(queue==='reviews'&&row.appeal?.state==='pending'){
            const appeal=document.createElement('p');appeal.textContent=L('appealPending')+' · '+row.appeal.reason;section.append(appeal);
          }
          if(queue==='reviews'&&row.replyAppeal?.state==='pending'){
            const appeal=document.createElement('p');appeal.textContent=L('sellerReviewReply')+' · '+L('appealPending')+' · '+row.replyAppeal.reason;section.append(appeal);
          }
          const choices=queue==='reviews'&&row.canDecideReplyAppeal===true?[['sellerReviewPublish','publishReply'],['sellerReviewHide','hideReply']]:queue==='reviews'&&row.canDecideAppeal===true?[['sellerReviewPublish','publish'],['sellerReviewHide','hide']]:queue==='reports'?(item.state==='pending'?[['adminDismiss','dismiss'],['sellerReviewHide','hide']]:[]):row.state==='pending'?[['sellerReviewPublish','publish'],['sellerReviewHide','hide']]:row.state==='published'&&row.replyState==='pending'?[['sellerReviewPublish','publishReply'],['sellerReviewHide','hideReply']]:[];
          for(const [key,decision] of choices){const b=document.createElement('button');b.type='button';b.className='outline-btn';b.textContent=L(key);b.onclick=async()=>{if(mine!==generation||b.disabled)return;const reason=await askAdminReason(L('adminDecisionReason'));if(!reason?.trim()||reason.length>500)return;b.disabled=true;try{await call('limbaSellerReview',{action:queue==='reports'?'resolve':row.canDecideReplyAppeal===true?'decideReplyAppeal':row.canDecideAppeal===true?'decideAppeal':'moderate',[queue==='reports'?'reportId':'reviewId']:item.id,revision:row.revision,decision,reason});if(mine===generation)await reviewQueue(queue,cursor);}catch(e){say(errorText(e));b.disabled=false;}};section.append(b);}
          list.append(section);
        }
        if(result.next){const more=document.createElement('button');more.type='button';more.className='outline-btn';more.textContent=L('adminMore');more.onclick=()=>void reviewQueue(queue,result.next);list.append(more);}
      }catch(e){if(mine===generation)say(errorText(e));}
    }
    panel.querySelectorAll('[data-review-queue]').forEach(b=>b.onclick=()=>void reviewQueue(b.dataset.reviewQueue));
    panel.querySelectorAll('[data-queue]').forEach(button=>button.onclick=()=>void load(button.dataset.queue));
    const lookup=el('privacyLookup');if(lookup)lookup.onsubmit=async event=>{event.preventDefault();const button=lookup.querySelector('button'),output=lookup.querySelector('[role=status]');button.disabled=true;output.textContent='';try{const data=await call('lookupAdminAccount',{uid:String(new FormData(lookup).get('uid')).trim()});if(!lookup.isConnected)return;output.textContent=[data.uid,...[['adminAccountVerified',data.emailVerified],['adminAccountDisabled',data.disabled],['adminAccountRestricted',data.restricted],['adminDeletionLock',data.deletion]].map(([key,value])=>`${L?.(key)||key}: ${value?'✓':'–'}`),`${L?.('adminDealerStatus')||text('Händlerstatus','Dealer status')}: ${data.dealerStatus??'–'}`].join(' · ');}catch(error){if(lookup.isConnected)say(errorText(error));}finally{button.disabled=false;}};
    const form=el('privacyRestriction');if(form)form.onsubmit=async event=>{event.preventDefault();const values=new FormData(form);const button=form.querySelector('button');button.disabled=true;try{const result=await call('restrictAccount',{uid:String(values.get('uid')).trim(),active:values.get('active')==='true',reason:String(values.get('reason'))});say(result.pendingApproval?text('Zweite unabhängige Freigabe erforderlich','Second independent approval required'):text('Schreibsperre aktualisiert','Write restriction updated'));form.reset();}catch(error){say(errorText(error));}finally{button.disabled=false;}};
  }
  return {attach,open};
}
