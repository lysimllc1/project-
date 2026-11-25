import asyncio
from playwright.async_api import async_playwright
SHOT='/tmp/claude-0/-home-claude/c38a1cef-dc91-53ad-91ac-2e77b29d451e/scratchpad/'
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); errs=[]
    for lang,vw in [('uk',{'width':1280,'height':800}),('ar',{'width':390,'height':844})]:
      ctx=await b.new_context(viewport=vw, is_mobile=vw['width']<500, has_touch=vw['width']<500); pg=await ctx.new_page()
      pg.on('pageerror', lambda e: errs.append(str(e)))
      await pg.route('**/react.production.min.js', lambda r: r.fulfill(path='/home/claude/shim/react.js'))
      await pg.route('**/react-dom.production.min.js', lambda r: r.fulfill(body='', content_type='text/javascript'))
      await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
      await pg.goto('file:///home/claude/dispatchsim/dist/local.html'); await pg.wait_for_selector('.wizard')
      await pg.select_option('.wizard select', lang); await pg.wait_for_timeout(200)
      await pg.click('.mode:nth-child(3)'); await pg.click('.wizard .btn.pri'); await pg.wait_for_selector('.app')
      for tb in ['dashboard','loads','settings']:
        await pg.evaluate(f"location.hash='{tb}'"); await pg.wait_for_timeout(300)
        ov=await pg.evaluate('document.documentElement.scrollWidth-innerWidth'); d=await pg.evaluate('document.documentElement.dir')
        print(lang,tb,'dir',d,'overflow',ov)
        await pg.screenshot(path=SHOT+f'{lang}_{tb}.png')
    print('errors',errs); await b.close()
asyncio.run(main())
