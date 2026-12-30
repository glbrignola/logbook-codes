# Checks the flight review for every kind of aircraft in Edge at 320 px wide. Usage: python test/phone_flight_review.py [address], next to phone.py.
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
    on=lambda:g.get_by_role('button',name='Continue').click()
    g.goto(URL);on()
    def review(category,cls=None):
        g.locator('#nav-home').click()
        if g.locator('#ask').is_visible(): g.get_by_role('button',name='Erase').click()
        opt=lambda n:g.locator('.option',has_text=n).first.click()
        opt(category);cls and opt(cls);extra=g.locator('.option',has_text='Additional training').count();opt('Flight review');on();tick('61.56(a):1');tick('61.56(a):2')
        boxes=g.locator('[data-do=endorseConfirm]');n=boxes.count()
        for i in range(n-1): boxes.nth(i).click()
        waits=g.locator('.endorsement').count()==1;boxes.nth(n-1).click()
        print('review',category,cls or '','| additional training',extra,'| conditions',n,'| warning',g.locator('#training-view p.attention').count(),'| waits for the last',waits,'| text',g.locator('.endorsement').count()==2,'| fits',fits())
    for r in (('Glider',),('Rotorcraft','Helicopter'),('Rotorcraft','Gyroplane'),('Lighter-than-air','Balloon'),('Powered-lift',),('Powered parachute','Sea'),('Weight-shift','Land'),('Airplane','Multiengine sea')):
        review(*r)
        if r[-1]=='Helicopter': shot('t9')
    b.close()
print('errors',errs)
