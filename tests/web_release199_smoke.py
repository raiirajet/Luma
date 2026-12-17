"""Actual web replacement form with mocked callable, no Firebase or network."""
from pathlib import Path
import sys
import base64
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root))
from qa_browser import launch_chromium, classic_icon_source
source=(root/'app.js').read_text();fn=source[source.index('async function sanitizedListingPhoto('):source.index('async function openPhotoOrder(')]
fixture='''
const state={view:'mine',user:{uid:'alice'}}, photoReplacementEnabled=true, calls=[];let fail=true;
const listing={uid:'alice',images:['https://example.test/a.jpg','https://example.test/b.jpg']};
const $=id=>document.getElementById(id),h=s=>String(s),safeURL=s=>s,L=s=>s,T=s=>s,toast=()=>{},modal=html=>$('modal').innerHTML=html,closeModal=()=>$('modal').innerHTML='';
const fetchListing=async()=>listing,marketplaceSearch={refresh:()=>{}};
const callSecureMarketplace=async(name,data)=>{calls.push([name,data]);if(fail)throw Error('conflict');return {ok:true};};
'''
with sync_playwright() as p:
    browser=launch_chromium(p,headless=True,args=['--no-sandbox'])
    for w,h in [(390,844),(1440,900)]:
        page=browser.new_page(viewport={'width':w,'height':h});page.route('**/*',lambda r:r.abort());errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content('<main id="modal"></main>');page.add_script_tag(content=classic_icon_source(root)+fixture+fn+"\nvoid openPhotoReplacement('car');")
        form=page.locator('#replacePhotoForm');form.locator('[name=slot]').evaluate("el=>{el.value='1';el.dispatchEvent(new Event('change',{bubbles:true}));}");assert page.locator('#replacePhotoThumb').get_attribute('src').endswith('/b.jpg')
        form.locator('[name=file]').set_input_files({'name':'fixture.jpg','mimeType':'image/jpeg','buffer':b'fixture'})
        form.locator('button').click();form.locator('[role=status]').get_by_text('replacePhotoFailed').wait_for();assert page.evaluate('calls.length')==0
        form.locator('[name=file]').set_input_files({'name':'fixture.jpg','mimeType':'image/jpeg','buffer':base64.b64decode(page.evaluate("""() => {const c=document.createElement('canvas');c.width=800;c.height=600;const x=c.getContext('2d');x.fillStyle='red';x.fillRect(0,0,800,600);return c.toDataURL('image/jpeg').split(',')[1]}"""))})
        form.locator('button').click();form.locator('[role=status]').get_by_text('replacePhotoFailed').wait_for();assert form.locator('button').is_enabled()
        page.evaluate('fail=false');form.locator('button').click();form.wait_for(state='detached');assert page.evaluate('calls[1][0]')=='replaceListingPhoto';assert page.evaluate('calls[1][1].slot')==1;assert page.evaluate('calls[1][1].expected.length')==2;assert not errors,errors
        print(f'PASS replacement form, conflict and retry {w}x{h}');page.close()
    browser.close()
