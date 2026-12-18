"""Offline DOM tests for the real communication and calculator UI, mocked Firebase."""
from pathlib import Path
import re, sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root))
from qa_browser import launch_chromium, classic_icon_module
module=classic_icon_module(root,'limba-market-ui.js')
lux=re.sub(r'\bexport (function|const)\b',r'\1',(root/'limba-lux-ui.js').read_text())
fixture='''
const $=id=>document.getElementById(id), h=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'), L=s=>s;
const callbacks={}, calls=[];
const stamp=n=>({seconds:n,nanoseconds:0,toDate:()=>new Date(n*1000)});
const doc=(n,sender='seller')=>({id:'m'+n,metadata:{fromCache:false},data:()=>({senderUid:sender,text:'message '+n,sequence:n,createdAt:stamp(n)})});
const rows=Array.from({length:50},(_,i)=>doc(100-i,i===1?'buyer':'seller'));
const snap=(docs)=>({docs,size:docs.length,empty:!docs.length,metadata:{fromCache:false}});
const thread={buyerUid:'buyer',sellerUid:'seller',participants:['buyer','seller'],listingTitle:'Car',blockedBy:[],messageSequence:100,lastSenderUid:'seller'};
let pref=false; const modules={getDocFromServer:async path=>({data:()=>path==='marketplaceRelease/v1_9'?{priceAlertsEnabled:true}:{enabled:pref}}),setDoc:async(path,data)=>{pref=data.enabled;calls.push(['pref',path,data.enabled])},serverTimestamp:()=>stamp(1),where:()=>null,collection:(_db,...path)=>path.join('/'),doc:(_db,...path)=>path.join('/'),query:(path,...args)=>({path,args}),orderBy:()=>null,limit:n=>n,documentId:()=>null,startAfter:row=>row.id,
 onSnapshot:(ref,...args)=>{const fn=args.find(x=>typeof x==='function');callbacks[ref.path||ref]=fn;if(ref==='chatThreads/thread')fn({exists:()=>true,data:()=>thread});else if(ref.path==='chatThreads/thread/messages')fn(snap(rows));else if(ref.path==='chatThreads')fn(snap([{id:'thread',data:()=>thread}]));return ()=>{};},
 getDocsFromServer:async ref=>{calls.push(['page',ref.args]);return snap([doc(50),doc(49)]);},httpsCallable:(_instance,name)=>async data=>{calls.push([name,data]);return {data:{}}}};
const state={locale:'de',user:{uid:'buyer',emailVerified:true},fb:{db:{},functions:{},modules},filters:{},searches:[]};
const modal=html=>$('modal').innerHTML=html;
const ui=createLimbaMarketplace({el:$,state,h,L,F:L,W:L,number:String,price:String,modal,toast:()=>{},openListing:()=>{},openAuth:()=>{}});
ui.openInbox(); document.querySelector('[data-thread]').click();
'''

with sync_playwright() as p:
    browser=launch_chromium(p,headless=True,args=['--no-sandbox'])
    for w,he in [(390,844),(1440,900)]:
        page=browser.new_page(viewport={'width':w,'height':he});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content('<style>.hidden{display:none}</style><main id="modal"></main>')
        page.add_script_tag(content=module+fixture)
        assert page.locator('.market-message').count()==50
        search=page.locator('#chatFilter')
        search.fill(' MESSAGE 49 ')
        assert page.locator('#chatMatches').inner_text()=='0 / 50'
        assert page.locator('.market-message').count()==0
        page.locator('#marketOlder').click()
        assert page.locator('#chatMatches').inner_text()=='1 / 52'
        assert page.locator('.market-message').count()==1
        search.fill('.*')
        assert page.locator('.market-message').count()==0
        search.fill('')
        page.locator('#marketMessage').fill('Entwurf')
        page.locator('[data-quick]').first.click()
        assert page.locator('#marketMessage').input_value()=='Entwurf\nchatAvailableQuestion'
        assert not page.evaluate("calls.some(([name])=>name==='sendListingMessage')")
        assert page.locator('.market-message').count()==52
        assert page.locator('.market-message').first.inner_text().startswith('message 49')
        assert not page.locator('#marketOlder').is_visible()
        page.evaluate("thread.sellerReadSequence=99;callbacks['chatThreads/thread']({exists:()=>true,data:()=>thread})")
        assert 'chatRead' in page.locator('.market-message.mine').inner_text()
        assert page.evaluate("calls.some(([n,args])=>n==='page'&&args.includes('m51'))")
        search.fill('message 49')
        page.evaluate("calls.length=0;callbacks['chatThreads/thread/messages'](snap([doc(101)]))")
        assert page.locator('#chatMatches').inner_text()=='1 / 53'
        assert not page.evaluate("calls.some(([name])=>name==='markListingChatRead')")
        page.evaluate("callbacks['chatThreads/thread']({exists:()=>false})")
        assert search.is_disabled() and not search.input_value()
        assert page.locator('.market-message').count()==0
        page.add_script_tag(content=lux+'''
        const experiences=createLimbaExperiences({el:$,state,h,L,T:L,F:L,X:L,price:n=>String(n)});
        modal(experiences.borderless({price:10000})); experiences.attachBorderless({price:10000});
        ''')
        page.locator('summary').click()
        for name,value in [('borderTransport','1000'),('borderCustoms','10'),('borderTax','20'),('borderRegistration','300')]:page.locator(f'[name={name}]').fill(value)
        page.locator('#borderlessForm button').click()
        assert '14820' in page.locator('#borderlessResult').inner_text()
        page.evaluate("ui.connectAccount(state.user);ui.openInbox('notifications');callbacks['users/buyer/notifications'](snap([{id:'notice',data:()=>({kind:'priceDrop',listingId:'car',listingTitle:'Car',previousPrice:20000,price:18000,createdAt:stamp(100),read:false})}]))")
        assert 'priceDrop: 20000 → 18000' in page.locator('[data-notice=notice]').inner_text()
        page.locator('#priceAlertPreference').check()
        page.wait_for_function("pref===true && !document.querySelector('#priceAlertPreference').disabled")
        page.locator('#priceAlertPreference').uncheck()
        page.wait_for_function("pref===false && !document.querySelector('#priceAlertPreference').disabled")
        assert not errors,errors
        print(f'PASS chat page, read receipt, price alert opt-in and Borderless form {w}x{he}')
        page.close()
    browser.close()
