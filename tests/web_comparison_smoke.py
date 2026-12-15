"""Browser regression for the actual comparison UI, with synthetic listings and no production services."""
from pathlib import Path
import sys, re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
from qa_browser import launch_chromium
module=re.sub(r'\bexport\s+(?=function|const)', '', (root/'limba-lux-ui.js').read_text())
with sync_playwright() as p:
    browser=launch_chromium(p,headless=True,args=['--no-sandbox'])
    for width,height in [(390,844),(1440,900)]:
        page=browser.new_page(viewport={'width':width,'height':height})
        page.route('**/*',lambda route:route.abort())
        page.set_content('<main id="modalContent"></main><div id="garageComparison"></div><div id="garageGrid"></div>')
        page.add_style_tag(content=(root/'styles.css').read_text())
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_script_tag(content=module+'''
        const vehicles=[1,2,3,4,5].map(i=>({id:'v'+i,title:'Test '+i,make:'Example',model:'M'+i,year:2020,price:10000+i*1000,mileage:20000*i,status:'active',category:'vehicles',consumptionL100km:i===1?8:null}));
        const state={locale:'en',user:{uid:'alice'},view:'garage',favorites:vehicles.map(c=>c.id),listings:vehicles};
        const el=id=>document.getElementById(id),saved=new Map(),selection=new Set(),notices=[];
        const ui=createLimbaExperiences({state,el,filtered:()=>[],carCard:c=>'<p>'+c.title+'</p>',cardGallery:()=>'',price:String,number:String,flag:String,countryLabel:String,h:String,safeURL:String,T:String,F:String,X:String,L:String,isDemo:()=>false,openDetails:()=>{},modal:html=>el('modalContent').innerHTML=html,toast:s=>notices.push(s),selection,fetchFresh:async id=>vehicles.find(c=>c.id===id),loadSaved:()=>saved.get(state.user.uid)||[],saveSaved:ids=>{saved.set(state.user.uid,ids);return true},allowPreview:false,clearQuick:()=>selection.clear()});
        el('garageGrid').innerHTML=ui.garageCards(vehicles);ui.render();
        ''')
        for i in range(4):
            page.locator('[data-garage-pick]').nth(i).check()
        page.locator('[data-garage-pick]').nth(4).click()
        assert page.evaluate('selection.size')==4
        assert page.evaluate("notices.includes('compareLimit')")
        page.locator('[data-compare-open]').click()
        page.locator('.compare-v2-table').wait_for()
        assert page.locator('.compare-v2-table thead th').count()==5
        assert page.locator('.compare-v2-table td').filter(has_text=re.compile(r'^noInfo>0
        page.locator('#compareDifferences').check()
        assert page.locator('tr[data-comparison-difference="false"]:visible').count()==0
        page.locator('#compareSave').click()
        assert page.evaluate("saved.get('alice')")==['v1','v2','v3','v4']
        page.locator('.compare-cost-card').first.locator('details').first.locator('summary').click()
        form=page.locator('[data-consumption-cost]').first
        for i,val in enumerate(['15000','2','600']): form.locator('input').nth(i).fill(val)
        form.locator('button').click()
        assert '3,000' in form.locator('output').inner_text()
        page.evaluate("state.user={uid:'bob'};ui.clearAll();document.getElementById('modalContent').innerHTML='';ui.render()")
        page.locator('[data-compare-load]').click()
        assert page.locator('.compare-v2-table').count()==0
        assert page.evaluate("notices.includes('compareEmptySaved')")
        assert not errors,errors
        page.close()
    browser.close()
print('PASS four-vehicle browser comparison, missing values, filtering, cost scenario and account isolation')
)).count()>0
        page.locator('#compareDifferences').check()
        assert page.locator('tr[data-comparison-difference="false"]:visible').count()==0
        page.locator('#compareSave').click()
        assert page.evaluate("saved.get('alice')")==['v1','v2','v3','v4']
        page.locator('.compare-cost-card').first.locator('details').first.locator('summary').click()
        form=page.locator('[data-consumption-cost]').first
        for i,val in enumerate(['15000','2','600']): form.locator('input').nth(i).fill(val)
        form.locator('button').click()
        assert '3,000' in form.locator('output').inner_text()
        page.evaluate("state.user={uid:'bob'};ui.clearAll();document.getElementById('modalContent').innerHTML='';ui.render()")
        page.locator('[data-compare-load]').click()
        assert page.locator('.compare-v2-table').count()==0
        assert page.evaluate("notices.includes('compareEmptySaved')")
        assert not errors,errors
        page.close()
    browser.close()
print('PASS four-vehicle browser comparison, missing values, filtering, cost scenario and account isolation')
