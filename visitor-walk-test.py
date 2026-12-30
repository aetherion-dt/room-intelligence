from pathlib import Path
from playwright.sync_api import sync_playwright
# The desk compares elapsed booking time with a single simulated signal.
def review_waits(browser,w,h,lang):
 p=browser.new_page(viewport=dict(width=w,height=h),has_touch=w<900,offline=True)
 p.set_default_timeout(3000)
 errors=[]
 p.on('pageerror',lambda x:errors.append(str(x)))
 p.goto(Path('campus/visitor.html').resolve().as_uri()+'?role=desk&lang='+lang)
 def hit(selector):
  if w<900:p.tap(selector)
  else:
   p.focus(selector)
   p.keyboard.press('Enter')
 root='#deskComparedesk '
 def bars():return p.locator(root+'progress').evaluate_all('els=>els.map(e=>e.value)')
 assert bars()==[50,30]
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 hit('[data-cmd=grace][data-id="15"]')
 assert bars()==[50] and '5' in p.inner_text(root+'strong')
 hit('[data-cmd=grace][data-id="10"]')
 for r in ['4','2','1']:
  p.select_option(root+'select',r)
  assert bars()==([50,30] if r=='1' else [50])
 hit(root+'[data-cmd=ask]')
 assert bars()==[50] and not p.locator('#desk [data-cmd=release]').count()
 hit('#staffTab')
 hit('#deskComparestaff summary')
 assert '50' in p.inner_text('#deskComparestaff')
 hit('#fieldTab')
 hit('#field [data-cmd=seen0][data-id="1"]')
 hit('#deskTab')
 assert bars()==[50,30]
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors
 print('review',w,lang,p.inner_text(root+'.reviewEvidence').splitlines()[-1])
 p.close()

with sync_playwright() as e:
 b=e.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
 for w,h in [(390,844),(820,1180),(1440,900)]:
  for lang in ['ko','en','ja']:
   review_waits(b,w,h,lang)
   p=b.new_page(viewport=dict(width=w,height=h),is_mobile=w<900,has_touch=w<900,reduced_motion='reduce' if lang!='en' else 'no-preference',offline=True)
   p.set_default_timeout(2000)
   errors=[]
   p.on('pageerror',lambda x:errors.append(str(x)))
   p.goto(Path('visitor.html').resolve().as_uri()+'?lang='+lang+'#find')
   hit=p.tap if w<900 else p.click
   hit('#bookingQuick .primary')
   hit('[data-cmd=visit]')
   if lang=='ja':p.evaluate("document.documentElement.dataset.theme='dark'")
   n='.visit3d .primary'
   for case,time in [(1,'09:10'),(2,'09:10'),(0,'09:00')]:
    hit(f'.visitChoices [data-case="{case}"]')
    result=p.inner_text('.visitOutcome')
    assert time in result and ('20' if case else '10') in result,result
    assert p.evaluate("state.now===540 && state.bookings.find(b=>b.mine).status==='예약'")
    assert float(p.get_attribute('.remaining','width'))==(200 if case else 300)
   for signal in ['미상','재실']:
    p.evaluate('(v)=>state.signals[3]=v',signal)
    hit('.visitChoices [data-case="2"]')
    assert '20' not in p.inner_text('.visitOutcome')
   p.evaluate("state.signals[3]='비어 있음'")
   hit('.visitChoices [data-case="0"]')
   for k in range(5):
    assert p.locator('.visitChoices').is_visible()==(k<3)
    print(w,lang,k,p.inner_text('.visit3d [role=status]'),p.locator(n).bounding_box()['y'])
    assert p.locator('.visit3d canvas').count()==1
    assert p.locator(n).bounding_box()['y']+44<=h
    assert p.evaluate("document.querySelector('.visit3d').scrollWidth<=document.querySelector('.visit3d').clientWidth")
    assert p.locator('.visit3d progress').evaluate('p=>p.value')==min(k*8,16)
    if k==1:
     hit('.visit3d .back')
     if lang=='en':p.wait_for_timeout(650)
     assert p.locator('.visit3d progress').evaluate('p=>p.value')==0
     hit(n)
     if lang=='en':p.wait_for_timeout(650)
    hit(n)
    if lang=='en':p.wait_for_timeout(620)
   assert p.locator('.booking.closed').count()
   assert not errors,errors
   p.close()
 b.close()
 print('9 visits passed')
