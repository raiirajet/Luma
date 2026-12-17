"""Browser smoke of the actual photo-order modal, with simulated server responses."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
from qa_browser import launch_chromium, classic_icon_source
source=(root/'app.js').read_text()
fn=source[source.index('async function openPhotoOrder('):source.index('function openSell(id=null)')]
fixture='''
const state={locale:'de',view:'mine',user:{uid:'alice'}};const calls=[];let fail=true;
const listing={uid:'alice',images:['https://example.test/a.jpg','https://example.test/b.jpg','https://example.test/c.jpg']};
const $=id=>document.getElementById(id),h=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
const safeURL=s=>s,L=s=>s,toast=()=>{},modal=html=>$('modal').innerHTML=html,closeModal=()=>$('modal').innerHTML='';
const fetchListing=async()=>listing, marketplaceSearch={refresh:()=>{}};
const callSecureMarketplace=async(name,data)=>{calls.push([name,data]);if(fail)throw Error('conflict');return {ok:true}};
'''
# Synthetic CSV fixture tests the importer, never enters a production catalog.
import hashlib
import runpy
import tempfile
eea=runpy.run_path(str(root/'tools/generate_eea_engine_reference.py'))
with tempfile.TemporaryDirectory() as tmp:
    csv_path=Path(tmp)/'fixture.csv'
    csv_path.write_text('Mk,Cn,Ft,ec (cm3),ep (KW),year,Status\n'
                        'Example,Model A,petrol,1498,110,2024,F\n'
                        'example,MODEL A,petrol,1498,110,2024,F\n'
                        'Example,Model A,electric,,150,2024,F\n'
                        'Example,Model B,diesel,2000,100,2024,P\n'
                        'Example,Model C,diesel,2000,100,2023,F\n',encoding='utf-8')
    sha=hashlib.sha256(csv_path.read_bytes()).hexdigest()
    result=eea['build'](csv_path,sha,2024)
    assert result['source']['acceptedRows']==3 and result['source']['variants']==2
    assert result['source']['registrationYear']==2024 and result['source']['status']=='final'
    assert result['models']==[{'make':'example','model':'model a','variants':[
        {'capacityCm3':None,'powerKw':150,'fuelSource':'electric'},
        {'capacityCm3':1498,'powerKw':110,'fuelSource':'petrol'}]}]
    try: eea['build'](csv_path,'0'*64,2024)
    except ValueError: pass
    else: raise AssertionError('Incorrect source hash accepted')
print('PASS EEA CSV importer provenance, final/year selection, deduplication and missing capacity')
with sync_playwright() as p:
    browser=launch_chromium(p,headless=True,args=['--no-sandbox'])
    for w,h in [(1440,900),(390,844)]:
        page=browser.new_page(viewport={'width':w,'height':h})
        page.route('**/*',lambda route:route.abort())
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content('<main id="modal"></main>')
        page.add_script_tag(content=classic_icon_source(root)+fixture+fn+"\nvoid openPhotoOrder('car');")
        page.locator('#photoOrderRows button[data-move="1"][data-step="-1"]').click()
        assert page.locator('#photoOrderRows img').first.get_attribute('src').endswith('/b.jpg')
        page.locator('#photoOrderSave').click()
        page.locator('#photoOrderNote').get_by_text('Nicht gespeichert',exact=False).wait_for()
        assert page.locator('#photoOrderSave').is_enabled()
        page.evaluate('fail=false');page.locator('#photoOrderSave').click()
        page.locator('#photoOrderSave').wait_for(state='detached')
        assert page.evaluate('calls[1][0]')=='reorderListingPhotos'
        assert page.evaluate('calls[1][1].order')==[1,0,2]
        assert page.evaluate('calls[1][1].expected')==['https://example.test/a.jpg','https://example.test/b.jpg','https://example.test/c.jpg']
        assert not errors,errors
        print(f'PASS photo order, conflict and retry {w}x{h}')
        page.close()
    page=browser.new_page()
    crop_source=source[source.index('function freePhotoCropBounds('):source.index('async function openPhotoReplacement(')]
    page.add_script_tag(content=crop_source)
    assert page.evaluate("freePhotoCropBounds(1000,600,[10,20,30,20])")=={'x':100,'y':120,'width':600,'height':360}
    assert page.evaluate("()=>{try{freePhotoCropBounds(100,100,[50,0,50,0]);return false}catch{return true}}")
    assert page.evaluate("""async()=>{const c=document.createElement('canvas');c.width=100;c.height=100;const x=c.getContext('2d');x.fillStyle='red';x.fillRect(0,0,50,100);x.fillStyle='blue';x.fillRect(50,0,50,100);const source=await new Promise(r=>c.toBlob(r,'image/jpeg'));const crop=await sanitizedListingPhoto(source,'freeCrop',[50,0,0,0]);const image=await createImageBitmap(crop);const result=image.width===50&&image.height===100;image.close();return result;}""")
    page.close()
    page=browser.new_page()
    page.route('https://drafts.test/**',lambda route:route.fulfill(status=200,content_type='text/html',body='<main></main>'))
    page.goto('https://drafts.test/')
    draft_source=(root/'limba-drafts.js').read_text()
    store=draft_source[draft_source.index('const PHOTO_DRAFT_TTL'):draft_source.index('const fieldLimits')].replace('export ','')
    page.add_script_tag(content=store)
    assert page.evaluate("""async()=>{const photos=[new Blob(['sample'],{type:'image/jpeg'})];
      if(!await storeDeviceDraftPhotos('alice','draft-a',photos,()=>true))return false;
      if(await readDeviceDraftPhotos('bob','draft-a')!==null||await readDeviceDraftPhotos('alice','draft-b')!==null)return false;
      const exported=await readDeviceDraftPhotoSnapshot('alice');
      if(exported?.draftId!=='draft-a'||exported.photos.length!==1||await readDeviceDraftPhotoSnapshot('bob')!==null)return false;
      if(await exported.photos[0].text()!=='sample')return false;
      if(await storeDeviceDraftPhotos('alice','draft-b',photos,()=>false))return false;
      await clearDeviceDraftPhotos('alice','draft-b');if((await readDeviceDraftPhotos('alice','draft-a'))?.length!==1)return false;
      await clearDeviceDraftPhotos('alice','draft-a');return await readDeviceDraftPhotos('alice','draft-a')===null&&await readDeviceDraftPhotoSnapshot('alice')===null;}""")
    print('PASS device photo IndexedDB account/draft isolation and deletion')
    page.close()
    browser.close()
