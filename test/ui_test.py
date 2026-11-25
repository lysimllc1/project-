import asyncio, sys, json
from playwright.async_api import async_playwright
SHOT='/tmp/claude-0/-home-claude/c38a1cef-dc91-53ad-91ac-2e77b29d451e/scratchpad/'
TABS=['dashboard','loads','trucks','drivers','map','messages','events','documents','finances','academy','coach','career','reports','settings']
async def setup(p, vw, mobile=False, lang=None):
    b=await p.chromium.launch()
    ctx=await b.new_context(viewport=vw, is_mobile=mobile, has_touch=mobile)
    pg=await ctx.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)[:300]))
    pg.on('console', lambda m: errs.append('CONSOLE '+m.text[:300]) if m.type=='error' and 'fonts.g' not in m.text and 'Failed to load resource' not in m.text else None)
    await pg.route('**/react.production.min.js', lambda r: r.fulfill(path='/home/claude/shim/react.js'))
    await pg.route('**/react-dom.production.min.js', lambda r: r.fulfill(body='', content_type='text/javascript'))
    await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    await pg.goto('file:///home/claude/dispatchsim/dist/local.html')
    await pg.wait_for_selector('.wizard', timeout=15000)
    return b, pg, errs
async def overflow(pg): return await pg.evaluate('document.documentElement.scrollWidth - innerWidth')
async def main(mode):
  async with async_playwright() as p:
    vw={'phone':{'width':390,'height':844},'tablet':{'width':820,'height':1180},'desktop':{'width':1440,'height':900}}[mode]
    b,pg,errs=await setup(p,vw,mode=='phone')
    await pg.fill('.wizard input[maxlength="30"]','Alex')
    await pg.click('.wizard .btn.pri')
    await pg.wait_for_selector('.app', timeout=10000)
    await pg.screenshot(path=SHOT+f'{mode}_dash.png')
    res={}
    for tb in TABS:
        await pg.evaluate(f"location.hash='{tb}'"); await pg.wait_for_timeout(350)
        res[tb]=await overflow(pg)
        if mode!='desktop' or tb in ('loads','map','messages','documents','drivers','reports'): await pg.screenshot(path=SHOT+f'{mode}_{tb}.png')
    print(mode,'overflow by tab:',{k:v for k,v in res.items() if v>0} or 'none')
    # Load board: open first load, counter, book
    await pg.evaluate("location.hash='loads'"); await pg.wait_for_timeout(400)
    first = '.lb-cards .lcard' if mode=='phone' or mode=='tablet' else '.lb-table tbody tr'
    n=await pg.locator(first).count(); print('loads listed', n)
    if n:
        await pg.locator(first).first.click(); await pg.wait_for_selector('.side', timeout=5000)
        feas=await pg.locator('.feas b').first.inner_text() if await pg.locator('.feas').count() else 'none'
        print('feasibility', feas)
        rate=await pg.locator('.rate-hero b').inner_text()
        await pg.fill('.side input[type=number]', str(int(rate.replace('$','').replace(',',''))+150)); await pg.click('.side .row .btn:has-text("counter")') if await pg.locator('.side .row .btn:has-text("counter")').count() else await pg.locator('.side .row.gap .btn').first.click()
        await pg.wait_for_timeout(200); print('neg msg:', (await pg.locator('.nmsg').inner_text()) if await pg.locator('.nmsg').count() else '-')
        if await pg.locator('.btn:has-text("Accept counter")').count(): await pg.click('.btn:has-text("Accept counter")')
        bk=pg.locator('.side-actions .btn.pri').first
        print('book enabled', await bk.is_enabled())
        if await bk.is_enabled(): await bk.click(); await pg.wait_for_timeout(300); print('after book:', (await pg.locator('.nmsg').last.inner_text()) if await pg.locator('.nmsg').count() else '')
        await pg.screenshot(path=SHOT+f'{mode}_detail.png')
        # message broker button
        await pg.click('.side .btn:has-text("Message broker")'); await pg.wait_for_timeout(300)
        print('chat open:', await pg.locator('.chat-h b').first.inner_text())
        await pg.fill('.composer textarea','what are your payment terms?'); await pg.click('.composer .btn.pri'); await pg.wait_for_timeout(3500)
        print('broker reply:', (await pg.locator('.bub.them').last.inner_text())[:120].replace('\n',' '))
    # driver chat
    await pg.evaluate("location.hash='messages'"); await pg.wait_for_timeout(300)
    if await pg.locator('.chat-h .only-m').is_visible(): await pg.click('.chat-h .only-m')
    await pg.locator('.th:has-text("Mike")').first.click(); await pg.fill('.composer textarea','hey how many hours do u have'); await pg.wait_for_timeout(200)
    print('grammar tip:', (await pg.locator('.gram').inner_text())[:100] if await pg.locator('.gram').count() else 'none')
    await pg.click('.composer .btn.pri'); await pg.wait_for_timeout(3500)
    print('driver reply:', (await pg.locator('.bub.them').last.inner_text())[:140].replace('\n',' '))
    # advance a day, handle event modal if any
    for i in range(3):
        await pg.click('.ctrl .btn:has-text("Next day")'); await pg.wait_for_timeout(500)
        while await pg.locator('.modal .opt').count():
            await pg.locator('.modal .opt').first.click(); await pg.wait_for_timeout(250)
    print('clock:', await pg.locator('.clock b').inner_text())
    await pg.evaluate("location.hash='documents'"); await pg.wait_for_timeout(300)
    if await pg.locator('.btn:has-text("Approve")').count(): await pg.locator('.btn:has-text("Approve")').first.click(); await pg.wait_for_timeout(200)
    await pg.evaluate("location.hash='reports'"); await pg.wait_for_timeout(300); await pg.screenshot(path=SHOT+f'{mode}_report.png')
    print('reports:', await pg.locator('.split-l .drow').count())
    await pg.evaluate("location.hash='settings'"); await pg.wait_for_timeout(300)
    await pg.locator('.slot .btn:has-text("Save")').first.click(); await pg.wait_for_timeout(300)
    print('slot meta:', (await pg.locator('.slot .sub').first.inner_text())[:80])
    print('final overflow', await overflow(pg))
    print('ERRORS', len(errs)); [print(' ',e) for e in errs[:12]]
    await b.close()
asyncio.run(main(sys.argv[1]))
