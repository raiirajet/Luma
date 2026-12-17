"""Offline browser smoke for the actual privacy UI with synthetic callable responses."""
from pathlib import Path
import sys, json, re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
from qa_browser import launch_chromium
module=(root/'limba-privacy-ui.js').read_text().replace('export function','function',1)
with sync_playwright() as p:
    browser=launch_chromium(p,headless=True,args=['--no-sandbox'])
    for width,height in [(1440,900),(390,844)]:
        page=browser.new_page(viewport={'width':width,'height':height},accept_downloads=True)
        page.route('**/*',lambda route:route.abort())
        page.set_content('<main id="modal"></main><button id="privacyOpen"></button>')
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_script_tag(content=module+'''
        const state={locale:'de',user:{uid:'alice'}}; const calls=[]; let reviewer=false;let reassigned=false;let documentState='in_review';
        const el=id=>document.getElementById(id);const modal=html=>el('modal').innerHTML=html;
        let comparison=['v1','v2'];let drive={favorites:true,searches:false,swipes:true,history:[{id:'v1',kind:'skip',at:1700000000000}]};let localPhoto={draftId:'draft-test',savedAt:1700000000000,expiresAt:1700604800000,photos:[new Blob([new Uint8Array([255,216,255,217])],{type:'image/jpeg'})]};const ui=createPrivacyUI({state,el,modal,toast:()=>{},openAuth:()=>{},L:key=>key,localPhotoSnapshot:async uid=>uid==='alice'?localPhoto:null,clearLocalPhotos:async()=>{localPhoto=null;},localComparison:()=>comparison,clearLocalComparison:()=>{comparison=[];return true},localDrive:()=>drive,clearLocalDrive:()=>{drive={};},call:async(name,data)=>{
          calls.push([name,data]);
          if(name==='getDeletionStatus')return {status:'none'};
          if(name==='getPrivacyRoles')return {moderator:false,privacyAdmin:false};
          if(name==='getLimbaTrustStatus')return {checks:{email:'confirmed',phone:'not_checked',identity:'not_checked',company:'not_checked',dealer:'not_checked',ownership:'not_checked',documents:'not_checked'},reviewEnabled:true,canReview:reviewer,vehicleDocumentReviewer:reviewer};
          if(name==='limbaTrustReview'&&data.action==='queue')return {items:[{id:'case-fixture',attempt:reassigned?'new-attempt':'old-attempt',kind:'identity',status:reassigned?'pending':'in_review',canRevoke:false,reassignCandidate:!reassigned}],next:null};
          if(name==='limbaTrustReview'&&data.action==='reassign'){if(data.attempt!=='old-attempt'||data.reason!=='Synthetic reason'||Object.hasOwn(data,'decision')||Object.hasOwn(data,'checksCompleted'))throw Error('Bad reassign payload');reassigned=true;return {status:'pending',attempt:'new-attempt'};}
          if(name==='limbaVehicleDocumentReview'&&data.action==='queue')return {items:[{entryId:'vehicle-proof',attempt:documentState==='in_review'?'old-doc':'new-doc',status:documentState,canReassign:documentState==='in_review',canRevoke:documentState==='reviewed'}],next:null};
          if(name==='limbaVehicleDocumentReview'&&data.action==='reassign'){if(data.attempt!=='old-doc'||data.reason!=='Document reassignment')throw Error('Bad reassignment');documentState='pending';return {status:'pending'};}
          if(name==='limbaVehicleDocumentReview'&&data.action==='view'){
            if(data.attempt!=='new-doc'||data.acceptMultiPage!==true)throw Error('Bad view');
            const c=document.createElement('canvas');c.width=40;c.height=40;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,40,40);const one=c.toDataURL('image/jpeg').split(',')[1];g.fillStyle='black';g.fillRect(0,0,40,40);const two=c.toDataURL('image/jpeg').split(',')[1];return {mime:'image/jpeg',pageCount:2,pages:[one,two],context:{make:'Synthetic',model:'Vehicle'}};
          }
          if(name==='limbaVehicleDocumentReview'&&data.action==='decide'){if(data.attempt!=='new-doc'||data.decision!=='reviewed'||data.checksCompleted!==true||data.reason!=='Document reviewed')throw Error('Bad decision');documentState='reviewed';return {status:'reviewed'};}
          if(name==='requestAccountDeletion')return {status:'pending'};
          if(name==='exportPersonalData')return {items:data.scope==='account'?[{id:'alice',data:{email:'alice@example.test'}}]:data.scope==='photoUploads'?[{id:'grant',data:{photoCount:2,uploadedSlots:[0],chunkProgress:[{slot:1,total:3,acknowledged:1}],binaryIncluded:false}}]:data.scope==='photoReplacementJobs'?[{id:'job',data:{listingId:'car',state:'pending',cleanupAt:null,binaryIncluded:false}}]:[],next:null};
          throw Error('Unexpected call');
        }});ui.attach();
        ''')
        page.locator('#privacyOpen').click();page.locator('#privacyStatus').get_by_text('Kein Antrag').wait_for()
        assert page.locator('#privacyAdminPanel [data-queue]').count()==0
        page.locator('#trustOpen').click();page.locator('#trustStatus').get_by_text('trustIdentity: trustNotChecked').wait_for()
        assert page.locator('#trustStatus input[type=file]').count()==2
        assert page.locator('#trustStatus').get_by_text('trustQueue').count()==0
        page.evaluate('reviewer=true')
        page.locator('#trustOpen').click()
        page.locator('#trustStatus').get_by_role('button',name='trustQueue',exact=True).click()
        reassign=page.locator('#trustStatus').get_by_role('button',name='trustReassign',exact=True)
        reassign.wait_for()
        reassign.click()
        assert not page.evaluate("calls.some(([n,d])=>n==='limbaTrustReview'&&d.action==='reassign')")
        page.locator('#trustStatus input[aria-label=trustReason]').fill('Synthetic reason')
        page.once('dialog',lambda dialog:dialog.accept())
        reassign.click()
        page.locator('#trustStatus').get_by_text('trustIdentity: trustPending').wait_for()
        assert reassign.count()==0
        assert page.evaluate("calls.filter(([n,d])=>n==='limbaTrustReview'&&d.action==='reassign').length===1")
        assert not page.evaluate("calls.some(([n,d])=>n==='limbaTrustReview'&&d.action==='view')")
        page.locator('#trustStatus').get_by_role('button',name='documentReviewTitle',exact=True).click()
        doc_section=page.locator('#trustStatus section').filter(has_text='vehicle-')
        doc_section.get_by_role('button',name='trustReassign',exact=True).wait_for()
        def accept_reassign(dialog):
            if dialog.type=='prompt': dialog.accept('Document reassignment')
            else: dialog.accept()
        page.on('dialog',accept_reassign)
        doc_section.get_by_role('button',name='trustReassign',exact=True).click()
        page.remove_listener('dialog',accept_reassign)
        doc_section.get_by_text('trustPending').wait_for()
        doc_section.get_by_role('button',name='trustView',exact=True).click()
        page.locator('#trustStatus img[alt="passEvidence 1/2"]').wait_for()
        page.locator('#trustStatus img[alt="passEvidence 2/2"]').wait_for()
        reason=page.locator('#trustStatus input[aria-label=trustReason]').last
        reason.fill('Document reviewed')
        page.locator('#trustStatus').get_by_role('button',name='documentReviewed',exact=True).click()
        assert not page.evaluate("calls.some(([n,d])=>n==='limbaVehicleDocumentReview'&&d.action==='decide')")
        page.locator('#trustStatus input[type=checkbox]').last.check()
        page.locator('#trustStatus').get_by_role('button',name='documentReviewed',exact=True).click()
        doc_section.get_by_text('documentReviewed').wait_for()
        assert page.evaluate("calls.filter(([n,d])=>n==='limbaVehicleDocumentReview'&&d.action==='decide').length===1")
        with page.expect_download() as download:
            page.locator('#privacyExport').click()
        payload=json.loads(Path(download.value.path()).read_text());assert payload['data']['account'][0]['id']=='alice';assert payload['data']['localComparisonIds']==['v1','v2'];assert payload['data']['localDrivePreferences']['history'][0]['id']=='v1'
        assert payload['data']['photoUploads'][0]['data']['chunkProgress']==[{'slot':1,'total':3,'acknowledged':1}]
        assert payload['data']['photoUploads'][0]['data']['binaryIncluded'] is False
        assert payload['data']['photoReplacementJobs'][0]['data']=={'listingId':'car','state':'pending','cleanupAt':None,'binaryIncluded':False}
        assert payload['data']['localDraftPhotoSnapshot']=={'draftId':'draft-test','savedAt':1700000000000,'expiresAt':1700604800000,'photoCount':1,'photosIncluded':False}
        page.locator('#privacyPhotoExport').click()
        with page.expect_download() as photo:
            page.locator('#privacyPhotoFiles button').first.click()
        assert photo.value.suggested_filename=='limba-draft-photo-1.jpg'
        assert Path(photo.value.path()).read_bytes()==bytes([255,216,255,217])
        page.once('dialog',lambda dialog:dialog.accept());page.locator('#privacyDelete').click()
        page.locator('#privacyStatus').get_by_text('Eingegangen').wait_for()
        assert page.evaluate("calls.some(([n,d])=>n==='requestAccountDeletion'&&d.confirm==='DELETE_ACCOUNT')")
        assert page.evaluate('comparison.length')==0
        assert page.evaluate('Object.keys(drive).length')==0
        assert page.evaluate('localPhoto===null')
        assert page.locator('#privacyPhotoFiles button').count()==0
        assert not errors,errors
        print(f'PASS privacy UI mock export/download and deletion request {width}x{height}')
        page.close()
    browser.close()
