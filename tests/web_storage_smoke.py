"""Run the offline preview with corrupted persisted values, without a network server."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from qa_browser import launch_chromium

html = (Path(__file__).resolve().parents[1] / 'preview.html').read_text(encoding='utf-8')
with sync_playwright() as p:
    browser = launch_chromium(p, headless=True, args=['--no-sandbox'])
    for width, height in [(1440, 900), (390, 844)]:
        page = browser.new_page(viewport={'width': width, 'height': height})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('**/*', lambda route: route.abort())
        page.evaluate('''() => {
            const entries = new Map(Object.entries({
                luma_auto_favorites: '{}', luma_auto_countries: '42',
                luma_auto_searches: '[null,{"name":"test","countries":{},"filters":{"model":4}}]',
                luma_auto_previewCars: 'true', luma_auto_currentSearch: '[]',
                luma_auto_language: 'false', luma_auto_previewSession: '{"username":42}'
            }));
            Object.defineProperty(window,'localStorage',{value:{
                getItem:key=>entries.get(key)??null,
                setItem:(key,value)=>entries.set(key,String(value)),
                removeItem:key=>entries.delete(key)
            }});
            const push=history.pushState.bind(history),replace=history.replaceState.bind(history);
            history.pushState=(s,t,u)=>push(s,t);history.replaceState=(s,t,u)=>replace(s,t);
        }''')
        page.set_content(html, wait_until='domcontentloaded')
        assert page.locator('#carGrid .car-card').count() == 1
        assert page.locator('#savedSearchesList [data-apply]').count() == 1
        assert page.locator('#keyword').input_value() == ''
        assert not errors, errors
        print(f'PASS malformed stored-state startup {width}x{height}, no page errors')
        page.close()
    browser.close()
