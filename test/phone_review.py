# Checks the review page in Edge at phone size. Usage: python test/phone_review.py [address], next to phone.py.
import sys
from playwright.sync_api import sync_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:4173/'
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(channel='msedge',headless=True)
    c=b.new_context(permissions=['clipboard-read','clipboard-write']);r=c.new_page();r.set_default_timeout(8000);r.on('pageerror',lambda e:errs.append(str(e)));r.set_viewport_size({'width':320,'height':640})
    fits=lambda:r.evaluate('document.documentElement.scrollWidth<=innerWidth')
    r.goto(URL+'review.html');print('review',r.locator('#progress').inner_text(),'| fits 320',fits())
    r.locator('[data-do=go][data-part=endorsements]').click();first=r.locator('.card h2').inner_text();r.locator('[data-do=ok]').click();print('review next',first,'->',r.locator('.card h2').inner_text())
    r.locator('[data-do=change]').click();print('text box free of the bar',r.evaluate("document.querySelector('#note').getBoundingClientRect().bottom<=document.querySelector('#bar').getBoundingClientRect().top"));r.locator('#note').fill('test <b>note');r.locator('[data-do=next]').click();r.locator('#overview').click()
    wide=[]
    for i in range(r.locator('[data-do=open]').count()):
        r.evaluate('i=>document.querySelectorAll("[data-do=open]")[i].click()',i)
        if not fits(): wide.append(r.locator('.card h2').inner_text())
        r.locator('#overview').click()
    r.reload();print('review kept',r.locator('#progress').inner_text(),'| too wide',wide)
    r.locator('[data-do=copy]').click();r.wait_for_timeout(200);print(r.evaluate('navigator.clipboard.readText()').encode('ascii','replace').decode());r.close()
    b.close()
print('errors',errs)
