"""Actual new web media form and admin panel; server responses are doubles."""
from pathlib import Path
import sys
import base64
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root))
from qa_browser import launch_chromium, classic_icon_source, classic_icon_module
source=(root/'app.js').read_text();fn=source[source.index('async function sanitizedListingPhoto('):source.index('async function openPhotoOrder(')]
privacy=classic_icon_module(root,'limba-privacy-ui.js')
fixture='''
const state={view:'mine',user:{uid:'alice'}},photoReplacementEnabled=true,calls=[];
const listing={uid:'alice',images:['https://example.test/a.jpg','https://example.test/b.jpg']};
const $=id=>document.getElementById(id),h=s=>String(s),safeURL=s=>s,L=s=>s,T=s=>s,toast=()=>{},modal=html=>$('modal').innerHTML=html,closeModal=()=>$('modal').innerHTML='';
const fetchListing=async()=>listing,marketplaceSearch={refresh:()=>{}};
const callSecureMarketplace=async(name,data)=>{calls.push([name,data]);return {ok:true};};
'''
admin_fixture='''
const state={locale:'en',user:{uid:'admin'}},calls=[];
const el=id=>document.getElementById(id),modal=html=>el('modal').innerHTML=html;
let dealerStatus='pending',proposalId=null,packages=[],assignments=[];
const ui=createPrivacyUI({state,el,modal,toast:()=>{},openAuth:()=>{},L:k=>k,call:async(name,data)=>{
 calls.push([name,data]);
 if(name==='getDeletionStatus')return {status:'none'};
 if(name==='getPrivacyRoles')return {moderator:true,privacyAdmin:false,dealerAdmin:true};
 if(name==='lookupAdminAccount')return {uid:data.uid,restricted:true,emailVerified:true,disabled:false,deletion:false,dealerStatus:'pending'};
 if(name==='listAdminCases')return {items:data.queue==='audit'?[{id:'event',data:{action:'dealer_approved',target:'alice'}}]:data.queue==='dealers'?[{id:'alice',data:{companyName:'Fixture dealer',status:dealerStatus,revocationProposalId:proposalId}}]:data.queue==='packages'?packages:data.queue==='packageAssignments'?assignments:data.queue==='restrictions'?[{id:'bob',data:{active:true,deletion:false}}]:data.queue==='accounts'?[{id:'bob',data:{restricted:true,emailVerified:true}}]:[],next:null};
 if(name==='reviewDealer'){dealerStatus=data.decision;return {status:dealerStatus};}
 if(name==='revokeDealer'){if(data.proposalId){dealerStatus='revoked';proposalId=null;return {status:dealerStatus,pendingApproval:false};}proposalId='proposal-test';return {status:dealerStatus,pendingApproval:true};}
 if(name==='saveDealerPackage'){packages=[{id:data.packageId,data:{name:data.name||'Test',active:data.active}}];return {active:data.active};}
 if(name==='assignDealerPackage'){assignments=data.remove?[]:[{id:data.uid,data:{packageId:data.packageId,expiresAt:Date.now()+86400000}}];return {packageId:data.packageId};}
 throw Error('unexpected '+name);
}});ui.attach();
'''
with sync_playwright() as p:
 browser=launch_chromium(p,headless=True,args=['--no-sandbox'])
 for w,h in [(390,844),(1440,900)]:
  page=browser.new_page(viewport={'width':w,'height':h});page.route('**/*',lambda r:r.abort());errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.set_content('<main id="modal"></main>');page.add_script_tag(content=classic_icon_source(root)+fixture+fn+"\nvoid openPhotoReplacement('car');")
  form=page.locator('#replacePhotoForm');form.locator('[name=operation]').select_option('add');assert form.locator('[name=slot]').is_disabled();assert page.locator('#replacePhotoThumb').is_hidden()
  form.locator('[name=file]').set_input_files({'name':'fixture.jpg','mimeType':'image/jpeg','buffer':base64.b64decode(page.evaluate("""() => {const c=document.createElement('canvas');c.width=800;c.height=600;const x=c.getContext('2d');x.fillStyle='red';x.fillRect(0,0,800,600);return c.toDataURL('image/jpeg').split(',')[1]}"""))});form.locator('button').click();form.wait_for(state='detached');assert page.evaluate("calls[0][1].operation==='add'&&calls[0][1].slot===2")
  page.evaluate("void openPhotoReplacement('car')");form.locator('[name=operation]').select_option('remove');assert form.locator('[name=file]').is_disabled();page.once('dialog',lambda d:d.dismiss());form.locator('button').click();assert page.evaluate('calls.length')==1
  page.once('dialog',lambda d:d.accept());form.locator('button').click();form.wait_for(state='detached');assert page.evaluate("calls[1][1].operation==='remove'&&!('base64' in calls[1][1])")
  page.evaluate("listing.images=['https://example.test/a.jpg'];void openPhotoReplacement('car')");assert form.locator('option[value=remove]').count()==0;page.evaluate("listing.images=Array.from({length:6},(_,i)=>'https://example.test/'+i+'.jpg');void openPhotoReplacement('car')");assert form.locator('option[value=add]').count()==0
  assert not errors,errors;page.close()
  page=browser.new_page(viewport={'width':w,'height':h});page.route('**/*',lambda r:r.abort());errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.set_content('<main id="modal"></main><button id="privacyOpen"></button>');page.add_script_tag(content=privacy+admin_fixture);page.locator('#privacyOpen').click();page.locator('#privacyLookup input').fill('bob');page.locator('#privacyLookup button').click();page.locator('#privacyLookup [role=status]').get_by_text('bob',exact=False).wait_for()
  page.locator('[data-queue=accounts]').click();page.locator('#privacyCases').get_by_text('bob',exact=False).wait_for();page.locator('[data-queue=restrictions]').click();page.locator('#privacyCases').get_by_text('bob',exact=False).wait_for();assert page.locator('#privacyCases button').count()==0
  page.locator('[data-queue=dealers]').click();page.locator('#privacyCases').get_by_text('Fixture dealer',exact=False).wait_for();page.locator('#privacyCases button').get_by_text('dealerApprove',exact=True).click();page.locator('.admin-reason-text').fill('verified');page.locator('.admin-decision-dialog .primary-btn').click();page.locator('#privacyCases').get_by_text('approved',exact=False).wait_for();assert page.evaluate("calls.some(([n,d])=>n==='reviewDealer'&&d.reason==='verified')")
  page.locator('#privacyCases button').get_by_text('dealerRevoke',exact=True).click();page.locator('.admin-reason-text').fill('review');page.locator('.admin-decision-dialog .primary-btn').click();page.locator('#privacyCases button').get_by_text('adminSecondApproval',exact=True).wait_for()
  page.locator('#privacyCases button').get_by_text('adminSecondApproval',exact=True).click();page.locator('.admin-reason-text').fill('second review');page.locator('.admin-decision-dialog .primary-btn').click();page.locator('#privacyCases').get_by_text('dealerRevoked',exact=False).wait_for();assert page.evaluate("calls.some(([n,d])=>n==='revokeDealer'&&d.proposalId==='proposal-test')")
  page.locator('[data-queue=packages]').click();form=page.locator('#privacyCases form');form.locator('[name=packageId]').fill('plan');form.locator('[name=name]').fill('Test Plan');form.locator('[name=reason]').fill('contract');form.locator('button').click();page.locator('#privacyCases').get_by_text('Test Plan',exact=False).wait_for()
  page.locator('[data-queue=packageAssignments]').click();form=page.locator('#privacyCases form');form.locator('[name=uid]').fill('alice');form.locator('[name=packageId]').fill('plan');form.locator('[name=durationDays]').fill('30');form.locator('[name=reason]').fill('contract');form.locator('button').click();page.locator('#privacyCases').get_by_text('alice',exact=False).wait_for();assert page.evaluate("calls.some(([n,d])=>n==='assignDealerPackage'&&d.durationDays===30)")
  page.locator('[data-queue=audit]').click();page.locator('#privacyCases').get_by_text('dealer_approved',exact=False).wait_for();assert not errors,errors
  page.close();print(f'PASS web photo add/remove/limits and admin lookup/decision/audit {w}x{h}')
 browser.close()
