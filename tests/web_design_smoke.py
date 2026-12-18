"""Real offline DOM preview at phone/tablet/desktop, with storage stub only."""
from pathlib import Path
import sys, os, json, time
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root))
from qa_browser import launch_chromium
html=(root/'preview.html').read_text()
capture_dir = Path(os.environ.get('LIMBA_QA_SCREENSHOTS', str(root/'qa-evidence'/'screenshots')))
capture_dir.mkdir(parents=True, exist_ok=True)
measurements = []
def capture(page, name, width, theme):
    # Actual browser-rendered offline preview; never a live account or production data.
    page.screenshot(path=str(capture_dir/f'{width}-{theme}-{name}.png'), animations='disabled')
with sync_playwright() as p:
    browser=launch_chromium(p,headless=True,args=['--no-sandbox'])
    for width,height in [(320,720),(390,844),(820,1180),(1440,900)]:
        page=browser.new_page(viewport={'width':width,'height':height}, reduced_motion='reduce')
        page.route('**/*',lambda route:route.abort())
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.evaluate('''() => { const data=new Map(); Object.defineProperty(window,'localStorage',{value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)}}); const push=history.pushState.bind(history),replace=history.replaceState.bind(history);history.pushState=(s,t,u)=>push(s,t);history.replaceState=(s,t,u)=>replace(s,t); }''')
        started=time.perf_counter()
        page.set_content(html,wait_until='domcontentloaded')
        measurements.append({'width':width,'height':height,'offline_domcontentloaded_ms':round((time.perf_counter()-started)*1000,1),'html_bytes':len(html.encode())})
        assert page.locator('#carGrid .car-card').count() == 1
        page.evaluate("setTheme('light')")
        assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()") == '#b74410'
        if width <= 760:
            assert page.evaluate("parseFloat(getComputedStyle(document.querySelector('.mobile-nav')).borderTopLeftRadius)") >= 24
        for theme in ['light','dark','system']:
            page.evaluate('(theme)=>setTheme(theme)',theme)
            assert page.locator('html').get_attribute('data-theme') == (None if theme=='system' else theme)
        # Premium tokens and cards remain consistent in both appearance modes.
        for premium_theme, expected in [('light','#edf2f7'),('dark','#1d2c39')]:
            page.evaluate('(theme)=>setTheme(theme)',premium_theme)
            assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--premium-surface-end').trim()")==expected
            assert page.locator('.car-card').first.evaluate("(e)=>parseFloat(getComputedStyle(e).borderTopLeftRadius)")==28
            assert page.locator('.dashboard-hero').evaluate("(e)=>getComputedStyle(e).backgroundImage.includes('gradient')")
            assert page.locator('.car-card').first.evaluate("(e)=>parseFloat(getComputedStyle(e).transitionDuration)")==0
        # A system-light client must render the same surfaces as explicit light.
        page.emulate_media(color_scheme='light', reduced_motion='reduce')
        page.evaluate("setTheme('light')")
        light_hero=page.locator('.market-hero').evaluate('(e)=>getComputedStyle(e).backgroundImage')
        assert 'gradient' in light_hero
        page.evaluate("setTheme('system')")
        assert page.locator('html').get_attribute('data-theme') is None
        assert page.locator('.market-hero').evaluate('(e)=>getComputedStyle(e).backgroundImage')==light_hero
        assert page.locator('meta[name="theme-color"]').get_attribute('content')=='#f5f6fb'
        page.emulate_media(color_scheme='dark', reduced_motion='reduce')
        assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()")=='#182632'
        assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--selection').trim()")=='#233b50'
        page.evaluate("setTheme('light')")
        assert page.locator('.market-hero').evaluate('(e)=>getComputedStyle(e).backgroundImage')==light_hero
        assert page.locator('#carGrid .card-details').first.evaluate('(e)=>parseFloat(getComputedStyle(e).minHeight)')>=48
        page.evaluate("setTheme('dark')")
        assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()")=='#182632'
        assert page.evaluate("parseFloat(getComputedStyle(document.querySelector('.car-card')).transitionDuration)<.001")
        if width in [390,1440]:
            capture(page,'marketplace',width,'dark')
            page.evaluate("setTheme('light')")
            capture(page,'marketplace',width,'light')
            page.evaluate("setTheme('dark')")
        # Collapsible filters, count, removable country chips, validation and full reset.
        page.locator('#advancedToggle').click()
        group=page.locator('[data-filter-group="filterGroupPrice"]')
        assert group.locator('#priceFrom').is_visible()
        group.locator('summary').click()
        assert not group.locator('#priceFrom').is_visible()
        group.locator('summary').focus()
        page.keyboard.press('Enter')
        assert group.locator('#priceFrom').is_visible()
        page.locator('#priceFrom').fill('70000')
        page.locator('#priceTo').fill('60000')
        assert page.locator('#filterValidation').is_visible()
        assert page.locator('#saveSearchBtn').is_disabled()
        page.locator('#priceFrom').fill('10000')
        assert page.locator('#filterValidation').is_hidden()
        page.evaluate("state.countries=['HR','AL'];searchChanged()")
        assert page.locator('#activeFilters [data-filter-remove]').count()==4
        page.locator('[data-filter-remove="country:AL"]').click()
        assert page.locator('#activeFilters [data-filter-remove]').count()==3
        assert page.evaluate("state.countries.join(',')")== 'HR'
        if width in [390,1440]:
            capture(page,'filters',width,'dark')
            page.evaluate("setTheme('light')")
            capture(page,'filters',width,'light')
            page.evaluate("setTheme('dark')")
        page.locator('#saveSearchBtn').click()
        page.wait_for_function("state.searches.length===1")
        page.evaluate("showView('settings');document.querySelector('#settingsCatCountries').open=true")
        page.locator('#savedSearchesList [data-apply]').click()
        assert page.locator('#priceFrom').input_value()=='10000'
        assert page.locator('#priceTo').input_value()=='60000'
        assert page.evaluate("state.countries.join(',')")=='HR'
        page.evaluate("showView('dashboard');showView('home')")
        assert page.locator('#priceFrom').input_value()=='10000'
        page.evaluate("showView('settings');document.querySelector('#settingsCatCountries').open=true")
        page.locator('#savedSearchesList [data-drop]').click()
        page.wait_for_function("state.searches.length===0")
        page.evaluate("document.querySelector('#settingsCatCountries').open=false;showView('home')")
        page.locator('#clearAll').click()
        assert page.locator('#activeFilters [data-filter-remove]').count()==0
        assert page.evaluate("state.countries.length===0 && state.radius===null")
        assert page.locator('#priceFrom').input_value()==''
        page.locator('#advancedToggle').click()
        page.locator('#carGrid .card-details').first.click()
        page.locator('#modalTitle').wait_for()
        if width in [390,1440]:
            capture(page,'vehicle-detail',width,'dark')
            page.evaluate("setTheme('light')")
            capture(page,'vehicle-detail',width,'light')
            page.evaluate("setTheme('dark')")
        assert page.locator('#modal').is_visible()
        assert page.evaluate("document.querySelector('main').inert && document.querySelector('#siteHeader').inert")
        assert page.evaluate("document.activeElement.id==='modalClose'")
        # Modal has no entrance animation when reduced motion is enabled.
        assert page.locator('.modal-panel').evaluate("(e)=>e.getAnimations().every(a=>a.id!=='limba-entrance')")
        page.keyboard.press('Shift+Tab')
        assert page.evaluate("document.querySelector('#modal').contains(document.activeElement)")
        page.keyboard.press('Tab')
        assert page.evaluate("document.activeElement.id==='modalClose'")
        # Focus from the non-tabbable heading must re-enter the active dialog.
        page.locator('#modalTitle').evaluate("(e)=>{e.tabIndex=-1;e.focus()}")
        page.keyboard.press('Tab')
        assert page.evaluate("document.activeElement.id==='modalClose'")
        assert page.locator('#detailOverview #modalTitle').count()==1
        assert page.locator('#detailSpecs .spec-table').count()==1
        assert page.locator('#detailHistory .limba-passport').count()==1
        assert page.locator('#detailSeller').count()==1
        assert page.locator('#detailContact').count()==0  # demo cannot contact
        assert page.locator('.detail-floating-actions #detailLike').count()==1
        assert page.locator('#detailPhotoPosition').inner_text().endswith('1 / 1')
        assert page.locator('.detail-section-nav button').count()==4
        page.locator('[data-detail-section="detailHistory"]').click()
        assert page.evaluate("document.activeElement.id === 'detailHistoryTitle'")
        assert page.locator('.detail-floating-actions').evaluate("(e)=>getComputedStyle(e).position")=='sticky'
        assert page.locator('#modalContent').evaluate("(e)=>e.scrollWidth <= e.clientWidth+2")
        page.locator('[data-detail-section="detailOverview"]').click()
        assert page.evaluate("document.querySelector('main').inert && document.querySelector('#siteHeader').inert")
        page.keyboard.press('Escape')
        assert not page.locator('#modal').is_visible()
        assert not page.evaluate("document.querySelector('main').inert")
        assert page.evaluate("document.activeElement.matches('.card-details')")
        # System motion preference is honoured for both transitions and skeletons.
        assert page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches")
        assert page.evaluate("(()=>{const e=document.createElement('div');e.className='car-skeleton';document.body.append(e);const v=getComputedStyle(e).animationName;e.remove();return v==='none'})()")
        page.emulate_media(reduced_motion='no-preference')
        page.locator('#carGrid .card-details').first.click()
        assert page.locator('.modal-panel').evaluate("(e)=>e.getAnimations().some(a=>a.id==='limba-entrance') || getComputedStyle(e).opacity==='1'")
        page.keyboard.press('Escape')
        page.emulate_media(reduced_motion='reduce')
        if width <= 760:
            nav=page.locator('.mobile-nav')
            assert nav.locator('button').count()==5
            assert nav.locator('button').nth(2).get_attribute('id')=='navSell'
            page.locator('#navSearch').click()
            assert page.locator('#navSearch').get_attribute('aria-current')=='page'
            assert page.locator('.mobile-nav [data-view="dashboard"]').get_attribute('aria-current') is None
            assert page.locator('#keyword').is_visible()
            page.locator('.mobile-nav [data-view="account"]').click()
            assert page.locator('#accountView').is_visible()
            assert page.locator('#accountView [data-view="performance"]').is_visible()
            assert page.locator('#accountView [data-view="swipe"]').is_visible()
            page.locator('.mobile-nav [data-view="dashboard"]').click()
            assert page.locator('#dashboardView').is_visible()
            assert page.locator('#dashboardView .car-card').count()==0
            assert page.locator('#navChatCount').is_hidden()
            assert page.locator('#headerNotificationCount').is_hidden()
        page.locator('#brandBtn').click()
        assert page.locator('#dashboardView').is_visible()
        assert page.locator('#dashboardView .car-card').count()==0
        assert page.locator('#dashboardProfile').is_hidden()
        assert page.locator('#dashboardBorderless').is_hidden()
        # Explicitly synthetic isolated fixtures: never shipped as application data.
        page.evaluate("""() => { serverActive=[{id:'qa-real',category:'vehicles',status:'active',title:'QA Golf',make:'Volkswagen',model:'Golf',body:'hatchback',fuel:'petrol',price:10000,createdAt:Date.now(),country:'HR',city:'Zagreb',condition:'used',transmission:'automatic',mileage:12345,year:2022,power:150,images:['https://example.test/a.jpg','https://example.test/b.jpg','javascript:bad','https://example.test/a.jpg']}];renderDashboard(); }""")
        assert page.locator('#dashboardView .car-card').count()==1
        gallery=page.locator('#dashboardView .card-gallery')
        assert '1 / 2' in gallery.locator('.card-photo-count').inner_text()
        assert page.locator('#dashboardView .card-new').count()==1
        assert page.locator('#dashboardView .card-reduction').count()==0
        # Exercise the structured live detail with isolated data, not a real backend.
        page.evaluate("""() => { showDetails('qa-real',{listing:{...serverActive[0],uid:'qa-seller',sellerType:'privateSeller',photoDetails:{1:{kind:'damage',note:'QA scratch'}},description:'QA description'},fromHistory:true}); }""")
        assert page.locator('#detailContact').is_visible()
        assert page.locator('#detailCompare').is_visible()
        assert page.locator('#detailPhotoPosition').inner_text().endswith('1 / 2')
        page.locator('#photoNext').click()
        assert page.locator('#detailPhotoPosition').inner_text().endswith('2 / 2')
        assert 'QA scratch' in page.locator('#detailPhotoCaption').inner_text()
        page.locator('#photoPrev').click()
        assert page.locator('#detailPhotoPosition').inner_text().endswith('1 / 2')
        assert page.locator('#detailHistory .spec-table').count()==1
        assert page.locator('#detailSpecs .market-battery').count()==0
        page.evaluate("closeModal({fromHistory:true})")
        assert page.locator('#modal').is_hidden()

        assert page.locator('#dashboardView .car-specs span').count()==6
        gallery.locator('[data-card-step="1"]').click()
        assert '2 / 2' in gallery.locator('.card-photo-count').inner_text()
        assert gallery.locator(':scope > img').get_attribute('src')=='https://example.test/b.jpg'
        gallery.locator('[data-card-step="-1"]').click()
        assert '1 / 2' in gallery.locator('.card-photo-count').inner_text()
        gallery.scroll_into_view_if_needed()
        bounds=gallery.bounding_box()
        x=bounds['x']+bounds['width']*.64; y=bounds['y']+bounds['height']*.35
        page.mouse.move(x,y); page.mouse.down(); page.mouse.move(x-65,y,steps=6); page.mouse.up()
        assert '2 / 2' in gallery.locator('.card-photo-count').inner_text()
        assert page.locator('#modal').is_hidden()
        page.evaluate("""() => {state.user={uid:'qa-home-user',displayName:'QA name'};state.searches=[{name:'QA saved search',filters:{make:'Volkswagen'},countries:[]}];persistAccount('homePersonal',true);dashboardRecent=['qa-real'];renderDashboard();}""")
        assert page.locator('#dashboardName').inner_text()=='QA name'
        assert page.locator('#dashboardView [data-apply]').count()==1
        assert page.locator('#dashboardView .car-card').count()==3
        page.evaluate("""() => {persistAccount('homePersonal',false);dashboardRecent=[];renderDashboard();}""")
        assert page.locator('#dashboardName').inner_text()==''
        assert page.locator('#dashboardEnable').count()==0
        assert page.locator('#dashboardView [data-apply]').count()==0
        assert page.locator('#dashboardView .car-card').count()==1
        page.evaluate("""() => {switchAccount(null);serverActive=[];renderDashboard();}""")
        assert page.locator('#dashboardProfile').is_hidden()
        assert page.locator('#dashboardView .car-card').count()==0
        page.locator('#dashboardKeyword').fill('Golf')
        page.locator('#dashboardSearch button').click()
        assert page.locator('#homeView').is_visible()
        assert page.locator('#keyword').input_value()=='Golf'
        page.evaluate("setFilter('keyword','');renderInputs()")
        if width==1440:
            page.locator('#loginBtn').focus()
            page.keyboard.press('ArrowDown')
            assert page.evaluate("document.activeElement.id==='accountOpenBtn'")
            page.keyboard.press('ArrowUp')
            assert page.evaluate("document.activeElement===Array.from(document.querySelectorAll('#accountMenu [role=menuitem]')).filter(e=>e.getClientRects().length&&!e.disabled).at(-1)")
            page.keyboard.press('Escape')
            assert page.locator('#accountMenu').is_hidden()
            assert page.evaluate("document.activeElement.id==='loginBtn'")
        # Profile navigation and accordions use actual controls, not hidden elements.
        page.evaluate("showView('account')")
        assert page.locator('#accountView').is_visible()
        assert page.locator('#profileName').inner_text()!=''
        assert page.locator('#profileAdmin').count()==0
        assert page.locator('#profilePrivacy').count()==0
        assert page.locator('#accountView .profile-group').count()==3
        assert page.locator('#profileMineCount').is_hidden()
        page.locator('#accountView [data-view="settings"]').click()
        assert page.locator('#settingsView details.settings-category').count()==8
        assert page.locator('#settingsCatAdmin').is_hidden()
        assert page.locator('#settingsCatDealers').is_hidden()
        assert page.locator('#settingsView details[open]').count()==0
        if width in [390,1440]:
            for theme in ['light','dark']:
                page.evaluate('(theme)=>setTheme(theme)',theme)
                capture(page,'settings',width,theme)
            page.evaluate("setTheme('light')")
        assert not page.locator('#settingsCatDesign').evaluate('(e)=>e.open')
        page.locator('#settingsCatDesign summary').click()
        assert page.locator('#settingsTheme').is_visible()
        page.locator('#settingsTheme').select_option('light')
        assert page.locator('html').get_attribute('data-theme')=='light'
        page.locator('#settingsCatDesign summary').click()
        assert page.locator('#settingsTheme').is_hidden()
        page.locator('#settingsCatCountries summary').click()
        page.locator('#settingsCountries').click()
        assert page.locator('#searchCountryPanel').is_visible()
        assert page.locator('#settingsView').is_visible()
        page.locator('#cancelCountries').click()
        assert page.locator('#settingsCountries').get_attribute('aria-expanded')=='false'
        page.locator('#settingsCatDesign summary').click()
        assert not page.locator('#settingsCatCountries').evaluate('(e)=>e.open')
        assert page.locator('#settingsLanguage').is_visible()
        assert page.locator('#settingsCurrency').input_value()==page.locator('#displayCurrency').input_value()
        page.locator('#settingsCurrency').select_option('EUR')
        assert page.locator('#displayCurrency').input_value()=='EUR'
        page.locator('#settingsCatApp summary').click()
        assert '2.0.3' in page.locator('#profileVersion').inner_text()
        page.evaluate("""() => {switchAccount({uid:'qa-profile',displayName:'QA Profile',email:'qa@example.test',emailVerified:true});state.favorites=['qa-fav'];state.searches=[{name:'QA Search',filters:{}}];renderProfile();}""")
        assert page.locator('#profileName').inner_text()=='QA Profile'
        assert page.locator('#profileFavoritesCount').inner_text()=='1'
        assert page.locator('#profileSearchCount').inner_text()=='1'
        assert page.locator('#settingsCatDealers').is_visible()
        assert page.locator('#settingsCatAdmin').is_hidden()
        page.evaluate("""() => {profileRoles={moderator:true};profileRolesUid='qa-profile';renderProfile()}""")
        assert page.locator('#settingsCatAdmin').is_visible()
        page.evaluate("switchAccount(null);renderAll()")
        assert page.locator('#settingsCatAdmin').is_hidden()
        assert page.locator('#profileFavoritesCount').is_hidden()
        assert page.locator('#profileEmail').inner_text()==''
        page.evaluate("showView('home')")
        for theme in ['light','dark']:
            page.evaluate('(theme)=>setTheme(theme)',theme)
            for language in ['de','en','sq','tr','el','sr-Latn','sr-Cyrl','sl','hr','mk','bs','cnr','bg','ro']:
                page.evaluate('(lang)=>{state.locale=lang;applyTranslations();}',language)
                assert page.locator('html').get_attribute('lang')==language
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'), (width,theme,language)
                assert page.locator('#carGrid .card-details').first.is_visible(),language
                page.evaluate("showView('account')")
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'), (width,theme,language,'profile')
                assert page.locator('#accountView [data-view=settings]').is_visible()
                page.evaluate("showView('settings')")
                assert page.locator('#settingsView details[open]').count()==0
                for category in ['Account','Design','Countries','Notifications','Privacy','App']:
                    page.locator('#settingsCat'+category+' summary').click()
                    assert page.locator('#settingsView details[open]').count()==1
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'), (width,theme,language,category)
                    if category=='Privacy':
                        page.locator('#settingsSafety').click()
                        assert page.locator('#modalTitle img').is_visible()
                        assert page.locator('#modalClose').evaluate('(b)=>b.offsetWidth>=48 && b.offsetHeight>=48')
                        assert page.locator('.modal-panel').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2'), (width,theme,language,'safety')
                        if language=='de' and width in [390,1440]:
                            capture(page,'safety',width,theme)
                        page.evaluate('closeModal({replaceHistory:true})')
                        assert page.evaluate("document.activeElement.id==='settingsSafety'")
                    if category=='Countries':
                        page.locator('#settingsCountries').click()
                        assert page.locator('#countryDialogTitle span').inner_text().strip()
                        assert page.locator('.country-dialog-content').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2'), (width,theme,language,'countries')
                        page.keyboard.press('Escape')
                        assert page.locator('#searchCountryPanel').is_hidden()
                        assert page.evaluate("document.activeElement.id==='settingsCountries'")
                    page.locator('#settingsCat'+category+' summary').click()
                page.evaluate("showView('home')")
        page.evaluate("state.locale='de';applyTranslations();setTheme('light')")
        if width in [390,1440]:
            for view in ['dashboard','account','favorites','performance','mine']:
                page.evaluate('(view)=>showView(view)',view)
                assert page.locator('#'+view+'View').is_visible()
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'), (width,view)
                for theme in ['light','dark']:
                    page.evaluate('(theme)=>setTheme(theme)',theme)
                    capture(page,view,width,theme)
            page.evaluate("setTheme('light');showView('home')")
        # Reflow at 200% text size in the actual browser, not simulated screenshots.
        page.evaluate("document.documentElement.style.fontSize='200%'")
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2'), (width,'200% root font')
        page.evaluate("document.documentElement.style.fontSize=''")
        assert not errors, errors
        print(f'PASS theme, detail modal, keyboard, 14-language layout {width}x{height}')
        page.close()
    browser.close()
(capture_dir.parent/'offline-performance.json').write_text(json.dumps({'scope':'offline Chromium DOMContentLoaded; not live network, LCP or Android performance','measurements':measurements},indent=2))
