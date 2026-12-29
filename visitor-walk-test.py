from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as e:
 b=e.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
 for w,h in [(390,844),(820,1180),(1440,900)]:
  for lang in ['ko','en','ja']:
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
   for k in range(5):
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
