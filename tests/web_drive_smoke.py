"""Actual Drive UI functions under synthetic offline fixtures; no production calls."""
from pathlib import Path
import sys,re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
from qa_browser import launch_chromium
client=re.sub(r'\bexport\s+(?=function|const)', '', (root/'limba-client-state.js').read_text())
app=(root/'app.js').read_text()
drive=app[app.index('function driveOwner()'):app.index('let modalReturnFocus')]
with sync_playwright() as p:
    browser=launch_chromium(p,headless=True,args=['--no-sandbox'])
    for width,height in [(390,844),(1440,900)]:
        page=browser.new_page(viewport={'width':width,'height':height})
        page.route('**/*',lambda route:route.abort())
        page.set_content('<div id="driveRecControls"><button id="driveUndoButton"></button><button id="driveSettingsButton"></button></div><div id="swipeActions"></div><div id="drivePhotoControls"></div><button id="swipeHelp"></button><div id="swipeCard"></div><button id="swipeFavorite"></button><div id="modal" class="hidden"></div>')
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_script_tag(content=client+'''
        const $=id=>document.getElementById(id),L=String,T=String,F=String,D=String,X=String,h=String,flag=String,number=String,displayPrice=String,safeURL=String,icon=()=>'',isDemo=c=>!!c.isDemo;
        const state={user:{uid:'alice'},filters:{},countries:[],radius:null,sort:'latest',swipeIndex:0,view:'swipe',favorites:['b'],searches:[],swipeSeen:true};
        const vehicles=[{id:'a',make:'Ford',title:'Ford A',model:'A',body:'wagon',fuel:'petrol'},{id:'b',make:'BMW',title:'BMW B',model:'B',body:'suv',fuel:'diesel'},{id:'c',make:'BMW',title:'BMW C',model:'C',body:'suv',fuel:'diesel'}].map(c=>({...c,category:'vehicles',status:'active',country:'AL',city:'Test',price:10000,mileage:20000,year:2020,images:[]}));
        const memory=new Map(),restore=(k,f)=>memory.get(k)||f,offlinePreview=false,favoriteCars=new Map(),quickCompareIds=new Set(),marketplaceSearch={pending:false,failed:false,hasMore:false,more(){}};
        const persistClientValueOriginal=persistClientValue; // Use the original storage helper against a fixture storage adapter.
        Object.defineProperty(window,'localStorage',{value:{setItem(k,v){memory.set(k.replace(/^luma_auto_/,''),JSON.parse(v));},getItem(k){return JSON.stringify(memory.get(k.replace(/^luma_auto_/,''))??null);}}});
        let driveEnabled=true,driveOrder=[],driveUndo=[],driveCurrentId=null,driveContext='',driveRows=new Map(),advanceSwipeAfterPage=false,drivePhotoId=null,drivePhotoIndex=0,tutorialOffered=true;
        const filtered=()=>vehicles,toast=()=>{},showTutorial=()=>{},hideTutorial=()=>{},modal=html=>{$('modal').innerHTML=html;$('modal').classList.remove('hidden')},renderAll=()=>renderSwipe(),openListing=()=>{};
        '''+drive+'''
        $('driveUndoButton').onclick=undoDrive;$('driveSettingsButton').onclick=driveSettings;renderSwipe();
        ''')
        assert page.evaluate('driveCurrentId')=='a'
        assert page.evaluate('drivePrefs().swipes') is False
        page.locator('#driveSettingsButton').click()
        page.locator('[data-drive-consent="favorites"]').check()
        page.locator('[data-drive-consent="swipes"]').check()
        assert page.evaluate('driveCurrentId')=='b'
        page.evaluate("swipeAction('left')")
        assert page.evaluate('driveCurrentId')=='c'
        assert page.evaluate("drivePrefs().history[0].id")=='b'
        assert page.evaluate("drivePrefs().history[0].kind")=='skip'
        page.locator('#driveUndoButton').click()
        assert page.evaluate('driveCurrentId')=='b'
        assert page.evaluate('drivePrefs().history.length')==0
        page.locator('#driveReset').click()
        assert page.evaluate('driveCurrentId')=='a'
        assert page.evaluate('drivePrefs().favorites') is False
        assert page.evaluate('state.favorites')==['b']
        page.locator('[data-drive-consent="swipes"]').check()
        page.evaluate("swipeAction('left')")
        assert page.evaluate('drivePrefs().history.length')==1
        page.evaluate("state.user={uid:'bob'};resetDriveSession();renderSwipe()")
        assert page.evaluate('drivePrefs().history.length')==0
        assert page.evaluate('driveUndo.length')==0
        assert not errors,errors
        page.close()
    browser.close()
print('PASS Drive opt-in, actual swipe/undo, reset, account separation and desktop/mobile fixtures')
