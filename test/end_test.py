import asyncio
from playwright.async_api import async_playwright
SHOT='/tmp/claude-0/-home-claude/c38a1cef-dc91-53ad-91ac-2e77b29d451e/scratchpad/'
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); errs=[]
    ctx=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True); pg=await ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('**/react.production.min.js', lambda r: r.fulfill(path='/home/claude/shim/react.js'))
    await pg.route('**/react-dom.production.min.js', lambda r: r.fulfill(body='', content_type='text/javascript'))
    await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
    await pg.goto('file:///home/claude/dispatchsim/dist/local.html?debug'); await pg.wait_for_selector('.wizard')
    await pg.click('.mode:nth-child(4)'); await pg.click('.wizard .btn.pri'); await pg.wait_for_selector('.app')
    await pg.click('.ctrl .btn:has-text("Next event")'); await pg.wait_for_timeout(400)
    print('event modal:', await pg.locator('.modal').count(), 'clock', await pg.locator('.clock b').inner_text())
    if await pg.locator('.modal .opt').count(): await pg.screenshot(path=SHOT+'event_modal.png'); await pg.locator('.modal .opt').first.click()
    await pg.click('.bell'); await pg.wait_for_timeout(200); n=await pg.locator('.notifs li').count(); print('notifs', n)
    if n: await pg.locator('.notifs li button').first.click(); await pg.wait_for_timeout(200); print('after notif click hash', await pg.evaluate('location.hash'))
    await pg.click('.bn:has-text("More"), .bn:last-child'); await pg.wait_for_timeout(200); print('sheet items', await pg.locator('.sheet-i').count())
    await pg.locator('.sheet-i').first.click()
    await pg.evaluate("window.__ds.fire(['Test termination'])"); await pg.wait_for_timeout(400)
    print('fired modal:', await pg.locator('.modal h2').first.inner_text()); await pg.screenshot(path=SHOT+'fired.png')
    print('overflow', await pg.evaluate('document.documentElement.scrollWidth-innerWidth'))
    await pg.click('.modal .btn:has-text("Return to Academy")'); await pg.wait_for_timeout(400)
    print('restarted mode:', await pg.locator('.nav-foot').inner_text())
    print('errors', errs); await b.close()
asyncio.run(main())
