"""Decode real synthetic images in Chromium, with network access disabled."""
from pathlib import Path
import re,sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
from qa_browser import launch_chromium
module=re.sub(r'\bexport (const|function|async function)\b',r'\1',(root/'limba-scan.js').read_text())
with sync_playwright() as p:
    browser=launch_chromium(p,headless=True,args=['--no-sandbox'])
    page=browser.new_page()
    page.route('**/*',lambda route:route.abort())
    page.set_content('<main></main>')
    page.add_script_tag(content=module)
    result=page.evaluate("""async ()=>{
      const make=async draw=>{const c=document.createElement('canvas');c.width=800;c.height=600;draw(c.getContext('2d'));return new File([await new Promise(resolve=>c.toBlob(resolve,'image/png'))],'synthetic.png',{type:'image/png'});};
      const dark=await make(ctx=>{ctx.fillStyle='#111';ctx.fillRect(0,0,800,600);});
      const pattern=await make(ctx=>{for(let y=0;y<8;y++)for(let x=0;x<8;x++){ctx.fillStyle=(x+y)%2?'#ddd':'#333';ctx.fillRect(x*100,y*75,100,75);}});
      const d=await scanPhoto(dark),a=await scanPhoto(pattern),b=await scanPhoto(pattern);
      let invalid=false;try{await scanPhoto(new File(['not an image'],'bad.png',{type:'image/png'}));}catch{invalid=true;}
      return {dark:d.issues,pattern:a.issues,duplicate:scanSimilar(a,b),different:scanSimilar(d,a),invalid,missing:scanMissing(['scanFront','scanInterior'])};
    }""")
    assert 'scanDark' in result['dark'] and 'scanBlur' in result['dark'],result
    assert not result['pattern'] and result['duplicate'] and not result['different'],result
    assert result['invalid'] and result['missing']==['scanRear','scanLeft','scanRight'],result
    print('PASS Limba Scan browser decoding, quality flags and duplicate checks')
    browser.close()
