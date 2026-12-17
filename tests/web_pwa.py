"""Actual service-worker smoke on loopback (secure context), no production network."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys, threading, time, os
from playwright.sync_api import sync_playwright
root = Path(__file__).resolve().parents[1]; sys.path.insert(0, str(root))
from qa_browser import launch_chromium
class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0].endswith('/config.js'):
            body=b'window.LIMBA_FIREBASE_CONFIG=null;window.LUMA_FIREBASE_CONFIG=null;'
            self.send_response(200); self.send_header('Content-Type','application/javascript'); self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(body))); self.end_headers(); self.wfile.write(body)
        else: super().do_GET()
    def log_message(self,*args): pass
def wait_until(page, predicate, timeout=15):
    # Use a DevTools function evaluation, not wait_for_function's string eval:
    # the production CSP intentionally disallows unsafe-eval.
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if page.evaluate(predicate):
            return
        time.sleep(0.1)
    raise AssertionError(f"Timed out waiting for {predicate}")

with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root/'dist'))) as server,sync_playwright() as p:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'; site=origin+'/web/'
    browser=launch_chromium(p,headless=True,args=['--no-sandbox'])
    context=browser.new_context(service_workers='allow')
    context.route('**/*',lambda route:route.continue_() if route.request.url.startswith(origin+'/') else route.abort())
    page=context.new_page(); page.goto(site,wait_until='load')
    wait_until(page, "() => navigator.serviceWorker.getRegistration().then(r => Boolean(r?.active))")
    page.reload(wait_until='domcontentloaded')
    wait_until(page, "() => Boolean(navigator.serviceWorker.controller)")
    # Real staged PWA: decode all local PNGs, including hidden feature assets.
    keys=["showroom","drive","garage","performance","borderless","radar","value","scan","trust","dealer","admin","vehicle_pass","comparison","connect","mycar","ai_assistant","language","export","delete","edit","share","check","undo"]
    assert page.evaluate("""async (keys)=> (await Promise.all(keys.map(async key=>{
        const img=new Image();img.src='assets/limba/premium/'+key+'.png';await img.decode();
        return img.naturalWidth===192&&img.naturalHeight===192;
    }))).every(Boolean)""",keys)
    assert page.locator('#dashboardTiles img.limba-branded-icon').count()==5
    assert page.locator('#dashboardTiles img.limba-branded-icon').evaluate_all("""async imgs=>{
        await Promise.all(imgs.map(i=>i.decode()));
        return imgs.every(i=>i.naturalWidth===192&&i.naturalHeight===192);
    }""")
    assert page.locator('#dashboardShowroom img.limba-branded-icon').is_visible()
    assert page.locator('#dashboardShowroom img.limba-branded-icon').evaluate("(i)=>i.getBoundingClientRect().width>=48")
    entries=page.evaluate("""async()=>{const names=await caches.keys(); const keys=[];for(const name of names){const c=await caches.open(name);keys.push(...(await c.keys()).map(r=>r.url));}return keys.sort()}""")
    assert entries==[site+'offline.css',site+'offline.html'],entries
    context.set_offline(True)
    page.reload(wait_until='domcontentloaded')
    assert page.get_by_role('heading',name='Keine Internetverbindung').is_visible()
    evidence=Path(os.environ.get('LIMBA_QA_SCREENSHOTS',str(root/'qa-evidence'/'screenshots')))
    evidence.mkdir(parents=True,exist_ok=True)
    for width,height in [(390,844),(1440,900)]:
        page.set_viewport_size({'width':width,'height':height})
        for theme,end in [('light','#edf2f7'),('dark','#1d2c39')]:
            page.emulate_media(color_scheme=theme,reduced_motion='reduce')
            assert page.locator('main').evaluate("(e)=>getComputedStyle(e).backgroundImage.includes('gradient')")
            assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--end').trim()")==end
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            page.screenshot(path=str(evidence/f'{width}-{theme}-pwa-offline.png'),animations='disabled')
    context.set_offline(False);page.reload(wait_until='domcontentloaded')
    assert page.locator('#dashboardView').is_visible()
    assert page.locator('#dashboardView .car-card').count() == 0
    page.locator('.main-nav [data-view="home"]').click()
    assert page.locator('#searchForm').is_visible()
    hero=page.locator('#homeView .market-hero-brand img.limba-branded-icon')
    assert hero.is_visible()
    assert hero.evaluate("async i=>{await i.decode();return i.naturalWidth===192}")
    page.screenshot(path=str(evidence/'1440-pwa-market-premium.png'),animations='disabled')
    print('PASS actual PWA registration, scope, cache allowlist, offline fallback and recovery')
    browser.close()
