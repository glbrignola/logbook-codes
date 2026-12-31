# Checks the Training checklist in Edge at 320 px wide. Usage: python test/phone_requirements.py [address], next to phone.py.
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
    bar=lambda n:g.locator('#bar').get_by_role('button',name=n).click()
    open_=lambda i:g.locator(f'.option[data-id="{i}"]').click()
    found=lambda:g.locator('#found').inner_text().replace('\n',' ')
    status=lambda i:g.locator(f'.option[data-id="{i}"] small').inner_text()
    g.goto(URL);g.get_by_role('button',name='Continue').click()
    print('buttons',g.locator('#nav button:visible').all_inner_texts(),'| fits',fits());g.locator('#nav-requirements').click();shot('q0')
    print('lists',g.locator('#requirements-view .option').count(),'| fits',fits())
    wide=[]
    for i in ('61.103','61.105','61.87','61.93','61.107','61.109','acs'):
        open_(i)
        if not fits(): wide.append(i)
        shot('q'+i)
        for k in range(g.locator('#requirements-view .check input').count()): g.locator('#requirements-view .check input').nth(k).set_checked(True)
        print(i,found().encode('ascii','replace').decode());bar('Back')
    print('too wide',wide)
    rows=g.locator('#requirements-view .option').evaluate_all("l=>l.map(e=>{const [a,b]=e.innerText.match(/(\\d+) of (\\d+) completed/).slice(1);return [e.dataset.id,+a,+b,e.classList.contains('complete'),getComputedStyle(e,'::after').content]})")
    wrong=[r for r in rows if (r[1]==r[2])!=r[3] or ('\u2713' in r[4])!=r[3]];print('marks',[r[:4] for r in rows],'| complete',sum(r[3] for r in rows),'| wrong',ascii(wrong));assert not wrong and 0<sum(r[3] for r in rows)<7;shot('r1')
    open_('61.105');print('complete list',found(),g.locator('#found.complete').count()==1);assert found()=='Everything completed';shot('r2');bar('Back')
    open_('acs');names=g.locator('.task button');print('tasks',names.count(),'| closed at first',g.locator('.points').count()==0)
    was=[g.locator('.task input').first.is_checked()];names.first.click();print('tap shows the points',g.locator('.points').count()==1,g.locator('.points h3').all_inner_texts(),'| tick unchanged',g.locator('.task input').first.is_checked()==was[0]);names.first.click();print('tap again hides them',g.locator('.points').count()==0)
    for k in range(names.count()): names.nth(k).click()
    print('all open',g.locator('.points').count(),'points',g.locator('.points li').count(),'boxes',g.locator('.points input').count(),'| fits',fits());shot('p1');names.first.click()
    for k in range(1,names.count()): names.nth(k).click()
    names.first.click();bar('Clear');names.first.click() if not g.locator('.points').count() else None
    task=g.locator('.acs').first;main=task.locator('.task input');points=task.locator('.points input');n=points.count()
    left=lambda e:e.bounding_box()['x'];print('indented',left(points.first)-left(main));assert left(points.first)-left(main)>=16
    assert not main.is_checked();points.first.click();print('one point: partly',main.evaluate('e=>e.indeterminate'),task.locator('.count').first.inner_text());assert main.evaluate('e=>e.indeterminate');shot('p2')
    for k in range(n): points.nth(k).set_checked(True)
    done=main.is_checked() and g.locator('.acs.complete').count()==1;print('all points: task ticked',done,task.locator('.count').first.inner_text(),'| fits',fits());assert done;shot('p3')
    points.last.click();assert not main.is_checked();main.click();assert main.is_checked() and points.last.is_checked();main.click();print('box of the task ticks and clears all',points.evaluate_all('l=>l.every(e=>!e.checked)'))
    main.click();bar('Back')
    open_('61.109')
    f=lambda k:g.locator(f'[data-hours="61.109:{k}"]')
    f('(a)(2)').press_sequentially('1.7');print('night',g.locator('[data-left="61.109:(a)(2)"]').inner_text(),'| focus kept',f('(a)(2)').input_value()=='1.7')
    f('(a)(3)').fill('x');print('no number',g.locator('[data-left="61.109:(a)(3)"]').inner_text())
    for k,v in (('total','41'),('dual','25'),('(a)(1)','3'),('(a)(2)','3,1'),('(a)(3)','3'),('(a)(4)','3'),('(a)(5)','10'),('(a)(5)(i)','5')): f(k).fill(v)
    print('all hours',found());bar('Back');print('status',status('61.109'),'|',status('61.103'))
    open_('61.109');print('Back kept',f('total').input_value());bar('Clear');print('Clear',f('total').input_value()=='',found()[:20]);bar('Back');print('other lists kept',status('61.105'),'|',status('61.103'))
    g.locator('#nav-home').click();print('Home asks',g.locator('#ask').is_visible());g.get_by_role('button',name='Erase').click();g.get_by_role('button',name='Continue').click();g.locator('#nav-requirements').click();print('erased',status('61.105'))
    g.locator('.option[data-id="61.87"]').click();y=lambda:g.evaluate('scrollY')
    link=g.locator('#requirements-view [data-id="first-solo:a6"]');link.scroll_into_view_if_needed();top=y();link.click()
    print('link opens A.6',g.evaluate("(r=>r.top>=0&&r.top<100)(document.querySelector('#text-a6').getBoundingClientRect())"));shot('l1');bar('Back');print('back in the list, same place',g.locator('#found').count()==1,abs(y()-top)<3)
    g.locator('main:not([hidden]) [data-do=seen][data-id=pretraining]').click();g.locator('main:not([hidden]) [data-do=seen][data-id=solo]').click();bar('Back');open_('61.93');print('same box in 61.93',g.locator('main:not([hidden]) [data-do=seen][data-id=pretraining]').is_checked());shot('l2')
    g.locator('#nav-endorse').click();g.locator('[data-do=stage][data-id=first]').click();box=lambda i:g.locator(f'main:not([hidden]) [data-do=seen][data-id={i}]').is_checked()
    print('and in the endorsement checklist',box('pretraining'),box('solo'),'| not ticked',box('pretest'));g.locator('[data-date=solo]').fill('2026-01-01');g.locator('main:not([hidden]) [data-do=seen][data-id=pretest]').click()
    g.locator('#nav-requirements').click();open_('61.87');print('the other way',g.locator('main:not([hidden]) [data-do=seen][data-id=pretest]').is_checked(),'| too old counts as missing','(n)' in found(),'| fits',fits());shot('l3')
    e=g.locator('#requirements-view [data-do=seen][data-id=solo]');e.scroll_into_view_if_needed();spot=lambda:e.evaluate('e=>e.getBoundingClientRect().top');was=spot();e.click();print('page does not jump after a tick',abs(spot()-was)<3)
    bar('Clear');g.locator('#nav-endorse').click();g.locator('[data-do=stage][data-id=first]').click();print('Clear cleared both',not(box('pretraining') or box('solo') or box('pretest')))
    g.locator('#nav-requirements').click();open_('61.87');pre=lambda:g.locator('#requirements-view [data-do=seen][data-id=pretest]');cond=lambda:[g.locator(f'#endorse-view [data-id="a3:{k}"]').is_checked() for k in range(3)]
    go=lambda:g.locator('#requirements-view [data-id="first-solo:a3"]').click()
    pre().click();go();print('box leaves the conditions empty',cond(),'| no text',g.locator('#text-a3 .endorsement:not(.signature)').count()==0);bar('Back');print('box still ticked',pre().is_checked());pre().click();go()
    tick=lambda k:g.locator(f'#endorse-view [data-id="a3:{k}"]').click()
    tick(0);tick(1);bar('Back');print('two of three: box empty',not pre().is_checked());go();tick(2);print('text shown',g.locator('#text-a3 .endorsement:not(.signature)').count()==1);bar('Back');print('all three: box ticked',pre().is_checked(),'(b)' not in found())
    go();tick(1);bar('Back');print('one less: box empty',not pre().is_checked());go();print('the others stay',cond());tick(1);bar('Clear');bar('Back');print('Clear at the endorsement clears the box',not pre().is_checked())
    go();[tick(k) for k in range(3)];bar('Back');bar('Clear');print('Clear in the list: box empty',not pre().is_checked());go();print('and the conditions',cond());bar('Back')
    g.locator('#requirements-view [data-do=seen][data-id=solo]').click();g.locator('#nav-endorse').click();g.locator('[data-do=stage][data-id=first]').click();g.locator('[data-date=solo]').fill('2026-01-01');g.locator('#endorse-view [data-id="first-solo:a6"]').click()
    print('no date before the conditions',g.locator('#text-a6 [data-date]').count()==0);[g.locator(f'#endorse-view [data-id="a6:{k}"]').click() for k in range(3)]
    date=g.locator('#text-a6 [data-date]');line=lambda:g.locator('#text-a6 .field:has([data-date]) + .note').inner_text();print('date from the checklist',date.input_value(),line());d=g.evaluate("new Date(Date.now()-864e5).toISOString().slice(0,10)")
    date.fill(d);print('new date',d,line(),'| text still shown',g.locator('#text-a6 .endorsement:not(.signature)').count()==1,'| fits',fits());shot('d1')
    date.fill('');print('no date',line());date.fill(d);bar('Back');print('same date in the checklist',g.locator('#checklist [data-date=solo]').input_value()==d)
    bar('Clear')
    # Every endorsement has its own date of signing, shown in its text.
    names=g.locator('#endorse-view .chip[data-do=endorse]').all_inner_texts();bad=[];texts={};seen=0;narrow=True
    for name in names:
        g.locator('#endorse-view .chip[data-do=endorse]',has=g.get_by_text(name,exact=True)).or_(g.locator('#endorse-view .chip[data-do=endorse]').filter(has_text=name)).first.click()
        for box_ in g.locator('#endorse-view [data-do=endorseConfirm]').all(): box_.set_checked(True)
        for card in g.locator('#endorse-view [id^=text-]').all():
            field=card.locator('[type=date]')
            text=card.locator('.endorsement').first;before=text.inner_text();field.fill(d);after=text.inner_text();seen+=1;texts[card.get_attribute('id')]=after
            if after==before or d[:4] not in after or field.count()!=1 or '20' in card.locator('.signature').inner_text() or 'instructor signature' not in card.locator('.signature').inner_text(): bad.append(name)
        narrow=narrow and fits()
        if name=='First solo': shot('s1')
        if 'Class B' in name: shot('s2')
        if g.locator('#text-a10').count():
            # The date of the flight is chosen, may be in the future, and stands in the text. It is the only date.
            card=g.locator('#text-a10');line=card.locator('.endorsement').first;flight=card.locator('[data-field="a10.date"]');flight.fill('2099-03-05')
            print('flight date',flight.get_attribute('type'),'5 Mar 2099' in line.inner_text(),'| no date at the start',line.inner_text().startswith('I have reviewed'),'| only date',card.locator('[type=date]').count()==1,'| fits',fits());shot('s3')
            flight.fill('');print('flight date empty again','date of the flight' in line.inner_text())
        bar('Clear')
        if g.locator('#endorse-view .signature').count(): bad.append('clear '+name)
        bar('Back')
    print('dated',seen,'endorsements in',len(names),'situations | wrong',bad,'| fits',narrow);[print(k,texts[k].replace('\n',' ').encode('ascii','replace').decode()[:75]) for k in texts]
    for name,ids in (('Next 90 days','a7'),('Solo at night','a5'),('Practical test','a1')):
        g.locator('#endorse-view .chip[data-do=endorse]',has_text=name).first.click()
        for k in range(g.locator(f'[data-id^="{ids}:"]').count()): g.locator(f'[data-id="{ids}:{k}"]').click()
        g.locator(f'#text-{ids} [data-date]').fill(d);print(ids,g.locator(f'#text-{ids} .field:has([data-date]) + .note').inner_text(),fits());bar('Clear');print('  cleared',g.locator('#endorse-view [type=date]').count()==0);bar('Back')
    b.close()
print('errors',errs)
