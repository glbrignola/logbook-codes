# Checks the app in Edge at phone size, also offline. Usage: python test/phone.py [address]
# Without an address: http://localhost:4173/ (start the app first with npm start).
import sys
from playwright.sync_api import sync_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:4173/'
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(channel='msedge',headless=True)
    c=b.new_context(viewport={'width':375,'height':812},permissions=['clipboard-read','clipboard-write']); g=c.new_page()
    g.on('pageerror',lambda e:errs.append(str(e))); g.on('console',lambda m:m.type=='error' and errs.append(m.text))
    g.goto(URL)
    print('sw',g.evaluate("Promise.race([navigator.serviceWorker.ready.then(()=>'active'),new Promise(s=>setTimeout(()=>s('none'),6000))])"))
    g.reload(); c.set_offline(True); g.reload(); print('offline title',g.title())
    pick=lambda n:g.get_by_role('button',name=n,exact=True).click()
    code=lambda:g.locator('.card p.code').first.inner_text().replace('\n',' ')
    pick('Ground effect');pick('Landings');pick('Show codes');print('ex1',code())
    g.locator('.check input').first.click();print('unticked',code())
    g.locator('.check input').first.click();g.locator('.suggestion').first.click();print('added',code())
    g.locator('[data-do=copy]').first.click();g.wait_for_timeout(200);print('clipboard',g.evaluate('navigator.clipboard.readText()'))
    g.reload();pick('Show codes');print('after reload',code())
    pick('Generate new code');g.get_by_text('Solo flight',exact=True).click()
    pick('3 takeoffs and landings, towered airport');pick('Show codes');print('solo unconfirmed',code())
    for i in range(4): g.locator('[data-do=confirm]').nth(i).click()
    print('ex2',code())
    pick('Generate new code');g.get_by_text('Pre-solo',exact=True).click()
    g.get_by_role('searchbox').fill('vor');print('search',g.locator('.chip').all_inner_texts())
    pick('VOR navigation');g.get_by_role('searchbox').fill('')
    for n in ('Power-on stall','Steep turns','Crosswind landings','Show codes'): pick(n)
    print('ex3',code())
    pick('Look up code');g.locator('#lookup').fill('61.87(d)(10), PA.VI.B');print('look up',g.locator('.found').count(),'codes');pick('Back to home')
    g.set_viewport_size({'width':320,'height':640});print('fits 320',g.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    c.set_offline(False);g.reload();g.wait_for_function("document.querySelector('#version').textContent.includes('latest')");print(g.locator('#version').inner_text())
    b.close()
print('errors (two failed version checks while offline are normal)',errs)
