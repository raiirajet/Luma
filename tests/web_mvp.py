"""End-to-end offline Limba preview listing lifecycle on desktop and real mobile viewport."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys, os
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from qa_browser import launch_chromium
import base64
import functools
import threading

root=Path(__file__).resolve().parents[1]
capture_dir=Path(os.environ.get('LIMBA_QA_SCREENSHOTS',str(root/'qa-evidence'/'screenshots')))
capture_dir.mkdir(parents=True,exist_ok=True)
def capture_wizard(page,width,step):
 for theme in ['light','dark']:
  page.evaluate('(theme)=>setTheme(theme)',theme)
  page.screenshot(path=str(capture_dir/f'{width}-{theme}-wizard-{step}.png'),animations='disabled')
 page.evaluate("setTheme('light')")
handler=functools.partial(SimpleHTTPRequestHandler,directory=str(root))
server=ThreadingHTTPServer(('127.0.0.1',0),handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as playwright:
  browser=launch_chromium(playwright,headless=True,args=['--no-sandbox'])
  for width,height in ((1440,900),(390,844)):
   ctx=browser.new_context(viewport={'width':width,'height':height},is_mobile=width<500,has_touch=width<500)
   page=ctx.new_page()
   ctx.route('**/*',lambda route:route.continue_() if route.request.url.startswith(f'http://127.0.0.1:{server.server_port}/') else route.abort())
   page.set_default_timeout(7000)
   errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{server.server_port}/preview.html',wait_until='domcontentloaded')
   page.locator('#carGrid .car-card').first.wait_for()
   if width<500:
    page.locator('.mobile-nav [data-view="account"]').click()
    page.locator('#accountSignIn').click()
   else:
    page.locator('#loginBtn').click()
    page.locator('#accountOpenBtn').click()
   assert page.locator('#demoQuick').count()==0
   page.locator('#registerCheck').check()
   page.locator('#authEmail').fill('preview-qa')
   page.locator('#authPassword').fill('local-test-password')
   page.locator('#authConfirm').fill('local-test-password')
   page.locator('#authSubmit').click()
   page.locator('#modal').wait_for(state='hidden')
   assert page.locator('#modal').is_hidden()
   add_listing=page.locator('#navSell' if width<500 else '#headerSell')
   add_listing.click()
   form=page.locator('#sellForm')
   next_step=form.locator('[data-wizard-action="next"]')
   assert form.is_visible()
   assert form.locator('#sellSubmit').is_hidden()
   assert form.locator('.wizard-counter').inner_text().startswith('1 / 10')
   capture_wizard(page,width,1)
   assert form.locator('.wizard-progress').get_attribute('max')=='10'
   next_step.click()
   next_step.click()  # Missing make/model must block advancement.
   assert form.locator('.wizard-counter').inner_text().startswith('2 / 10')
   if form.locator('#sellMakeDropdown').is_hidden():
    form.locator('[data-catalog-toggle="sellMake"]').click()
   assert form.locator('#sellMakeDropdown .catalog-option:not(.catalog-clear)').count()>=600
   assert form.locator('#sellMakeDropdown [data-catalog-choice="Toyota"]').count()==1
   form.locator('#sellMakeDropdown [data-catalog-choice="Toyota"]').click()
   form.locator('[data-catalog-toggle="sellModel"]').click()
   assert form.locator('#sellModelDropdown [data-catalog-choice="Corolla"]').count()==1
   form.locator('#sellModelDropdown [data-catalog-choice="Corolla"]').click()
   next_step.click()
   form.locator('[name="year"]').select_option('2020')
   assert 'EPA/DOE' in form.locator('#engineReferenceInfo').inner_text()
   assert ' L' in form.locator('#engineReferenceInfo').inner_text()
   form.locator('[name="mileage"]').fill('56000')
   form.locator('[name="power"]').fill('120')
   form.locator('[name="engineName"]').fill('2.0 Hybrid')
   form.locator('[name="engineCapacity"]').fill('1987')
   form.locator('[name="fuel"]').select_option('electric')
   form.locator('[name="batteryCapacityKwh"]').fill('72.5')
   form.locator('[name="electricRangeKm"]').fill('420')
   form.locator('[name="electricConsumptionKwh100km"]').fill('17.5')
   form.locator('[name="batteryHealth"]').fill('91.5')
   form.locator('[name="batteryMeasuredAt"]').fill('2025-01-10')
   form.locator('[name="batteryIssuer"]').fill('Independent EV service')
   form.locator('[name="batteryUrl"]').fill('https://example.test/report')
   next_step.click()
   form.locator('[name="equipmentText"]').fill('Heated seats, navigation')
   form.locator('[name="description"]').fill('Reliable and well maintained Toyota. <em data-fixture="note">Service history</em>.')
   next_step.click()
   form.locator('[name="serviceHistory"]').fill('Service recorded at 50000 km.')
   form.locator('[name="documentNotes"]').fill('Invoices available on request.')
   next_step.click()
   assert form.locator('.wizard-counter').inner_text().startswith('6 / 10')
   capture_wizard(page,width,6)
   # Reopen draft; text and progress survive, photo selection does not.
   page.reload(wait_until='domcontentloaded')
   page.locator('#carGrid .car-card').first.wait_for()
   add_listing.click()
   form=page.locator('#sellForm')
   next_step=form.locator('[data-wizard-action="next"]')
   assert form.locator('.wizard-counter').inner_text().startswith('6 / 10')
   assert form.locator('[name="serviceHistory"]').input_value()=='Service recorded at 50000 km.'
   png = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/rpsAAAAASUVORK5CYII=')
   form.locator('#sellImages').set_input_files({'name':'bumper.png','mimeType':'image/png','buffer':png})
   assert form.locator('.market-photo-slot').count()==1
   assert form.locator('.market-photo-slot legend').inner_text()
   form.locator('.market-photo-slot button').nth(2).click()
   assert form.locator('.market-photo-slot').count()==0
   assert form.locator('#sellImages').evaluate('(input) => input.files.length')==0
   # Use a browser-generated valid JPEG for actual rotate/crop decoding.
   image_data = page.evaluate("""() => {const c=document.createElement('canvas');c.width=800;c.height=600;const x=c.getContext('2d');x.fillStyle='red';x.fillRect(0,0,800,600);return c.toDataURL('image/jpeg').split(',')[1]}""")
   # Attach a valid little-endian EXIF GPS IFD containing a synthetic latitude.
   # Verify browser re-encoding strips the metadata without losing the image.
   assert page.evaluate("""async (encoded) => {
     const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
     const tiff=new Uint8Array(80),v=new DataView(tiff.buffer);
     tiff.set([73,73,42,0,8,0,0,0]);v.setUint16(8,1,true);
     v.setUint16(10,0x8825,true);v.setUint16(12,4,true);v.setUint32(14,1,true);v.setUint32(18,26,true);
     v.setUint16(26,2,true);v.setUint16(28,1,true);v.setUint16(30,2,true);v.setUint32(32,2,true);tiff[36]=78;
     v.setUint16(40,2,true);v.setUint16(42,5,true);v.setUint32(44,3,true);v.setUint32(48,56,true);
     // Synthetic EXIF pointer and rational data; no real location used.
     v.setUint32(56,45,true);v.setUint32(60,1,true);v.setUint32(64,0,true);v.setUint32(68,1,true);v.setUint32(72,0,true);v.setUint32(76,1,true);
     const payload=new Uint8Array([69,120,105,102,0,0,...tiff]);
     const source=new File([bytes.slice(0,2),new Uint8Array([255,225,0,payload.length+2]),payload,bytes.slice(2)],'metadata.jpg',{type:'image/jpeg'});
     const cleaned=await sanitizedListingPhoto(source);
     const raw=new Uint8Array(await cleaned.arrayBuffer());
     const marker=[69,120,105,102,0,0];
     const contains=raw.some((_,i)=>marker.every((b,j)=>raw[i+j]===b));
     const image=await createImageBitmap(cleaned);const dimensions=image.width===800&&image.height===600;image.close();
     return !contains&&dimensions&&cleaned.type==='image/jpeg';
   }""",image_data)
   form.locator('#sellImages').set_input_files({'name':'bumper.jpg','mimeType':'image/jpeg','buffer':base64.b64decode(image_data)})
   form.locator('[name="photoKind0"]').select_option('damage')
   form.locator('[name="photoNote0"]').fill('Scratch on the rear bumper.')
   form.locator('.market-photo-slot button').nth(4).click()
   page.wait_for_function("""() => document.querySelector('#sellImages').files[0]?.lastModified > 0 && document.querySelector('.market-photo-slot img')?.naturalWidth===600 && document.querySelector('.market-photo-slot img')?.naturalHeight===800""")
   assert form.locator('[name="photoKind0"]').input_value()=='damage'
   assert form.locator('[name="photoNote0"]').input_value()=='Scratch on the rear bumper.'
   form.locator('.market-photo-slot button').nth(5).click()
   crop=form.locator('[data-free-crop]')
   crop.locator('button').nth(1).click()
   assert crop.count()==0
   assert form.locator('.market-photo-slot img').first.evaluate('(img)=>img.naturalWidth===600&&img.naturalHeight===800')
   form.locator('.market-photo-slot button').nth(5).click()
   crop=form.locator('[data-free-crop]')
   for index,value in enumerate([10,25,20,15]):
    crop.locator('input[type=range]').nth(index).evaluate('(input,value)=>{input.value=String(value);input.dispatchEvent(new Event("input",{bubbles:true}))}',value)
   crop.locator('button').first.click()
   page.wait_for_function("""() => document.querySelector('.market-photo-slot img')?.naturalWidth===420 && document.querySelector('.market-photo-slot img')?.naturalHeight===480""")
   assert form.locator('[name="photoNote0"]').input_value()=='Scratch on the rear bumper.'
   form.locator('[name="photoNote0"]').fill('Scratch on the rear bumper.')
   # Photo relayout must not start a smooth implicit scroll while the user advances.
   assert next_step.evaluate("(e)=>getComputedStyle(e.closest('.modal-panel')).scrollBehavior")=='auto'
   next_step.hover()
   assert next_step.evaluate("(e)=>getComputedStyle(e).transform")=='none'
   next_step.click()
   form.locator('[name="price"]').fill('14800')
   next_step.click()
   form.locator('[name="city"]').fill('Sarajevo')
   next_step.click()
   assert form.locator('.wizard-counter').inner_text().startswith('9 / 10')
   capture_wizard(page,width,9)
   assert 'Toyota Corolla' in form.locator('.listing-draft-preview').inner_text()
   assert form.locator('[data-fixture="note"]').count()==0
   next_step.click()
   assert form.locator('.wizard-counter').inner_text().startswith('10 / 10')
   capture_wizard(page,width,10)
   form.locator('#sellSubmit').click()
   page.locator('#modal').wait_for(state='hidden')
   assert page.locator('#mineGrid [data-edit]').count()==1
   page.locator('#mineGrid [data-edit]').click()
   form=page.locator('#sellForm')
   assert form.is_visible()
   assert form.locator('[name="city"]').input_value()=='Sarajevo'
   assert '50000' in form.locator('[name="serviceHistory"]').input_value()
   assert form.locator('[name="photoNote0"]').input_value()=='Scratch on the rear bumper.'
   assert form.locator('[name="batteryCapacityKwh"]').input_value()=='72.5'
   assert form.locator('[name="electricRangeKm"]').input_value()=='420'
   assert form.locator('[name="equipmentText"]').input_value()=='Heated seats, navigation'
   assert form.locator('[name="batteryHealth"]').input_value()=='91.5'
   form.locator('[name="city"]').fill('Tirana')
   form.locator('[name="price"]').fill('14500')
   form.locator('#sellSubmit').click()
   page.locator('#modal').wait_for(state='hidden')
   assert page.locator('#mineGrid [data-edit]').count()==1
   assert page.locator('#mineGrid .car-card').first.inner_text().find('Toyota')>=0
   page.locator('#mineGrid .car-card').first.click()
   assert '50000' in page.locator('.limba-passport').inner_text()
   assert page.get_by_text('<em data-fixture="note">Service history</em>', exact=False).is_visible()
   assert page.locator('[data-fixture="note"]').count() == 0
   assert 'Scratch on the rear bumper.' in page.locator('#detailPhotoCaption').inner_text()
   assert '91,5' in page.locator('#detailSpecs .market-battery').inner_text()
   assert page.locator('#detailHistory .limba-passport').count()==1
   assert page.locator('#detailContact').count()==0
   assert page.locator('#detailDealerPanel button').count()==0
   assert page.locator('#detailCompare').count()==1
   assert page.locator('.market-battery a').get_attribute('href')=='https://example.test/report'
   page.locator('#detailLike').click()
   assert page.locator('#detailLike').get_attribute('aria-pressed')=='true'
   page.locator('#detailBack').click()
   add_listing.click()
   form=page.locator('#sellForm')
   next_step=form.locator('[data-wizard-action="next"]')
   assert form.locator('.wizard-counter').inner_text().startswith('1 / 10')
   next_step.click()
   form.locator('[name="make"]').fill('Audi')
   form.locator('[name="make"]').press('Escape')
   form.locator('[name="model"]').fill('RS6')
   form.locator('[name="model"]').press('Escape')
   form.locator('[name="modelExtension"]').fill('MTM')
   next_step.click()
   form.locator('[name="year"]').select_option('2021')
   form.locator('[name="mileage"]').fill('33000')
   form.locator('[name="power"]').fill('700')
   form.locator('[name="engineName"]').fill('4.0 V8 Biturbo')
   form.locator('[name="engineCapacity"]').fill('3996')
   next_step.click()
   form.locator('[name="modificationNotes"]').fill('MTM tuning, Stage 2, Gewindefahrwerk reported by seller.')
   form.locator('[name="description"]').fill('Performance estate with a declared MTM upgrade and servicing notes.')
   next_step.click()
   next_step.click()
   next_step.click()
   form.locator('[name="price"]').fill('97000')
   form.locator('[name="customsStatus"]').select_option('cleared')
   next_step.click()
   form.locator('[name="city"]').fill('Zagreb')
   next_step.click()
   next_step.click()
   form.locator('#sellSubmit').click()
   page.locator('#modal').wait_for(state='hidden')
   assert page.locator('#mineGrid .car-card').count()==2
   page.locator('#mineGrid .car-card').first.click()
   assert 'MTM tuning, Stage 2, Gewindefahrwerk' in page.locator('.limba-passport').inner_text()
   page.locator('#detailLike').click()
   page.locator('#detailBack').click()
   route='#headerPerformance' if width<500 else '.main-nav [data-view="performance"]'
   page.locator(route).click()
   assert page.locator('#performanceGrid .car-card').count()==1
   assert page.locator('#performanceGrid .tuning-badge').count()==2
   assert 'verzollt' in page.locator('#performanceGrid .customs-badge').inner_text()
   if width<500:
    page.locator('.mobile-nav [data-view="account"]').click()
    page.locator('#accountView [data-view="favorites"]').click()
   else:
    page.locator('#loginBtn').click()
    page.locator('#accountMenu [data-view="favorites"]').click()
   assert page.locator('#favoritesGrid .garage-pick').count()==2
   page.locator('#favoritesGrid [data-garage-pick]').nth(0).check()
   page.locator('#favoritesGrid [data-garage-pick]').nth(1).check()
   assert page.locator('[data-compare-open]').is_enabled()
   page.locator('[data-compare-open]').click()
   assert 'Toyota' in page.locator('#modalContent').inner_text()
   assert 'Audi' in page.locator('#modalContent').inner_text()
   assert page.locator('#compareImportForm').count()==0
   assert page.locator('#modalContent .compare-table').count()==1
   page.locator('#modalClose').click()
   quick=page.locator('#favoritesGrid [data-card-compare]')
   assert quick.count()==2
   assert quick.nth(0).get_attribute('aria-pressed')=='true'
   assert quick.nth(1).get_attribute('aria-pressed')=='true'
   page.locator('[data-compare-clear]').click()
   assert quick.nth(0).get_attribute('aria-pressed')=='false'
   assert quick.nth(1).get_attribute('aria-pressed')=='false'
   quick.nth(0).click()
   assert quick.nth(0).get_attribute('aria-pressed')=='true'
   quick.nth(1).click()
   page.locator('#modalContent .compare-table').wait_for()
   assert 'Toyota' in page.locator('#modalContent').inner_text()
   assert 'Audi' in page.locator('#modalContent').inner_text()
   page.locator('#modalClose').click()
   page.evaluate('showView("mine")')
   page.locator('#mineGrid .my-car-item').first.locator('[data-status="sold"]').click()
   assert page.locator('#mineGrid .my-car-item').first.locator('[data-status="active"]').count()==1
   page.locator('#mineGrid .my-car-item').first.locator('[data-status="active"]').click()
   assert page.locator('#mineGrid .my-car-item').first.locator('[data-status="sold"]').count()==1
   page.once('dialog',lambda dialog:dialog.accept())
   page.locator('#mineGrid [data-delete]').first.click()
   assert page.locator('#mineGrid [data-edit]').count()==1
   page.once('dialog',lambda dialog:dialog.accept())
   page.locator('#mineGrid [data-delete]').first.click()
   assert page.locator('#mineGrid [data-edit]').count()==0
   assert errors==[],errors
   print(f'PASS MVP {width}px: local account, create, edit, sold, reactivate, delete')
   ctx.close()
  browser.close()
finally:
 server.shutdown()
