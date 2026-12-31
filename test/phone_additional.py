# Checks Additional training in Edge at 320 px wide. Usage: python test/phone_additional.py [address], next to phone.py.
import sys
from playwright.sync_api import sync_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:4173/'
SHOTS=sys.argv[2] if len(sys.argv)>2 else None
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(channel='msedge',headless=True)
    g=b.new_page(viewport={'width':320,'height':640});g.set_default_timeout(8000);g.on('pageerror',lambda e:errs.append(str(e)))
    fits=lambda:g.evaluate('document.documentElement.scrollWidth<=innerWidth')
    shot=lambda n:SHOTS and g.screenshot(path=f'{SHOTS}/{n}.png',full_page=True)
    code=lambda:g.locator('#training-view p.code').inner_text().replace('\n',' ')
    tick=lambda key,do='trained':g.locator(f'[data-do={do}][data-id="{key}"]').click()
    g.goto(URL);g.locator('.option',has_text='Additional training').click();shot('t0');g.get_by_role('button',name='Continue').click();shot('t1')
    print('trainings',g.locator('[data-do=training]').count(),'| private screens hidden',not g.locator('#nav-endorse').is_visible(),'| fits',fits())
    g.locator('[data-id=tailwheel]').click();tick('61.31(i)(1):i');tick('61.31(i)(1):iii');print('line',code());shot('t2')
    print('endorsement waits',g.locator('.endorsement').count()==0);tick('61.31(i)(1):ii','trainedEarlier');print('line unchanged',code())
    for i in range(4): g.locator(f'[data-id="a75:{i}"]').click()
    g.locator('[data-field=model]').fill('Citabria');print('text',g.locator('.endorsement').first.inner_text().replace('\n',' ').encode('ascii','replace').decode());shot('t3');print('fits',fits())
    g.reload();print('after reload: line',code(),'| earlier lessons forgotten',g.locator('.endorsement').count()==0)
    back=lambda:g.locator('#bar').get_by_role('button',name='Back').click()
    on=lambda:g.get_by_role('button',name='Continue').click()
    back();back();print('review not in the list, own choice on the first page',g.locator('.option',has_text='Flight review').count()==1);g.locator('.option',has_text='Flight review').click();on();print('opens at once',g.locator('#training-view h2').first.inner_text());tick('61.56(a):1');tick('61.56(a):2')
    for i in range(4): g.locator(f'[data-id="a69:{i}"]').click()
    g.locator('[data-review]').fill('2026-12-30');print('review',code(),'|',g.locator('.card .note',has_text='Counts through').inner_text(),'|',g.locator('.endorsement .filled').inner_text(),'| fits',fits());shot('t4')
    g.locator('[data-sign=a69]').fill('2026-12-30');print('signed',g.locator('.signature .filled').inner_text(),fits())
    g.locator('[data-do=clear]').click();print('cleared',code());tick('61.56(a):1');tick('61.56(a):2')
    for i in range(4): g.locator(f'[data-id="a69:{i}"]').click()
    print('date forgotten',g.locator('[data-review]').input_value()=='',g.locator('[data-sign=a69]').input_value()=='')
    back();print('review: back to the first page',g.locator('#start-view').is_visible());g.locator('.option',has_text='Additional training').click();on();g.locator('[data-id=tailwheel]').click()
    wide=[]
    for i in ('complex','highperf','altitude'):
        g.locator('#bar [data-do=training]').click();g.locator(f'[data-id={i}]').click()
        for k in range(g.locator('[data-do=trained]').count()): g.locator('[data-do=trained]').nth(k).click()
        for k in range(g.locator('[data-do=endorseConfirm]').count()): g.locator('[data-do=endorseConfirm]').nth(k).click()
        print(i,code(),'| text shown',g.locator('.endorsement').count()==2)
        if not fits(): wide.append(i)
    shot('t5');print('too wide',wide)
    print('exceptions above the lesson',g.locator('#training-view .card h2').first.inner_text())
    back();print('back: list, started',g.locator('.option',has_text='started').count());shot('t6');back();print('back: first page',g.locator('#start-view').is_visible());on()
    g.locator('[data-id=altitude]').click();print('Back kept',code(),'| endorsement kept',g.locator('.endorsement').count()==2)
    g.locator('[data-do=clear]').click();print('clear',code());back();print('only this one cleared, started',g.locator('.option',has_text='started').count())
    g.locator('#nav-home').click();shot('t8');g.get_by_role('button',name='Erase').click();on();print('Home erased all, started',g.locator('.option',has_text='started').count())
    back();g.locator('.option',has_text='Private Pilot').click();on()
    print('back to private',g.locator('#lesson-view').is_visible(),g.locator('#nav-endorse').is_visible());shot('t7')
    b.close()
print('errors',errs)
