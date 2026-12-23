"""Run after npm test with Python Playwright and a Chromium installation."""
from playwright.sync_api import sync_playwright,expect
import os,json,subprocess,shutil
worker=subprocess.Popen(['node','tests/http.mjs'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
def route(r):
    req=r.request
    worker.stdin.write(json.dumps(dict(url=req.url,method=req.method,body=req.post_data))+'\n')
    worker.stdin.flush()
    r.fulfill(**json.loads(worker.stdout.readline()))
url='https://game.test/'
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'))
    ctx=browser.new_context(viewport={'width':428,'height':926},has_touch=True)
    ctx.route('**/*',route)
    def enter(link):
        p=ctx.new_page()
        p.on('pageerror',lambda err:errors.append(str(err)))
        p.goto(link)
        p.wait_for_selector('#hand',timeout=8000)
        assert not p.locator('dialog').is_visible(),errors
        return p
    p=enter(url)
    assert p.evaluate("!!document.querySelector('canvas').getContext('webgl2')")
    if os.getenv('SCREENSHOT'):p.screenshot(path=os.environ['SCREENSHOT'])
    for w,h in [(390,713),(320,680),(926,428),(844,390),(1440,900),(428,926)]:
        p.set_viewport_size(dict(width=w,height=h))
        for cat in ['Cleaning','Kitchen','Basics']:
            p.get_by_role('button',name=cat,exact=True).click()
            bad=p.evaluate("""()=>[...document.querySelectorAll('button')].filter(el=>{
             const r=el.getBoundingClientRect()
             return r.width && (r.left<0 || r.right>innerWidth+1 || r.top<0 || r.bottom>innerHeight+1 || r.width<44 || r.height<44 || el.scrollWidth>el.clientWidth+1 ||
             !(el.textContent.trim()||el.getAttribute('aria-label')))}).map(b=>b.outerHTML.slice(0,70))""")
            assert not bad,(w,h,cat,bad)
        print('viewport',w,h,'passed',flush=True)
    p.locator('#press').tap()
    expect(p.get_by_role('dialog')).to_be_visible()
    p.locator('#next').tap()
    for _ in range(3):p.touchscreen.tap(63,475)
    expect(p.locator('#parts')).to_have_text('3')
    p.locator('#dust').tap();p.touchscreen.tap(63,475)
    expect(p.locator('#parts')).to_have_text('0')
    def belt():
        p.locator('#belt').tap()
        p.mouse.move(63,475);p.mouse.down()
        p.mouse.move(245,475,steps=9);p.mouse.up()
        expect(p.locator('#confirm')).to_be_visible()
    belt();p.locator('#cancel').tap()
    belt();p.locator('#confirm').tap()
    expect(p.locator('#press')).to_have_attribute('data-locked','false',timeout=12000)
    p.locator('#inspect').tap();p.touchscreen.tap(63,475)
    expect(p.locator('#details')).to_contain_text('Vacuum')
    p.locator('#close').tap()
    p.reload();expect(p.locator('#grid')).to_have_text('1/3')
    print('WebGL, gathering, construction, belt cancel/confirm, delivery, unlock, inspector and reload passed',flush=True)
    if os.getenv('FULL_LINE'):
        import math,re
        def tile(q,r):
            return round(214+(q+r/2)*math.sqrt(3)*428/12.3),round(926*.47+r*1.5*.79*428/12.3)
        def place(t,k):
            p.locator('#'+t).tap()
            p.touchscreen.tap(*tile(*k))
        def wire(*path):
            p.locator('#belt').tap()
            p.mouse.move(*tile(*path[0]));p.mouse.down()
            for k in path[1:]: p.mouse.move(*tile(*k))
            p.mouse.up()
            expect(p.locator('#review')).to_contain_text('Build')
            p.locator('#confirm').tap()
        expect(p.locator('#parts')).to_have_text(re.compile('[3-9]|[1-9][0-9]+'),timeout=20000)
        place('press',(-2,1))
        expect(p.locator('#goal')).to_contain_text('Ship clean plates',timeout=30000)
        for _ in range(4):p.touchscreen.tap(*tile(-3,1))
        place('power',(-2,0))
        p.get_by_role('button',name='Cleaning',exact=True).tap()
        for t,k in [('plate',(-1,-2)),('soap',(3,-2)),('water',(3,0)),('mix',(2,-2)),('wash',(0,-1))]:
            place(t,k)
        expect(p.locator('#grid')).to_have_text('8/11')
        wire((3,0),(3,-1),(2,-1),(2,-2))
        wire((3,-2),(2,-2))
        wire((2,-2),(1,-2),(0,-1))
        wire((-1,-2),(-1,-1),(0,-1))
        wire((0,-1),(0,0),(0,1))
        expect(p.locator('#goal')).to_contain_text('Deliver orders',timeout=30000)
        print('Cleaning line delivered five plates',flush=True)
        for _ in range(4):p.touchscreen.tap(*tile(-3,1))
        p.get_by_role('button',name='Basics',exact=True).tap()
        place('power',(-2,2))
        p.get_by_role('button',name='Cleaning',exact=True).tap()
        place('water',(2,2))
        p.get_by_role('button',name='Kitchen',exact=True).tap()
        for t,k in [('veg',(-2,3)),('cook',(0,3)),('serve',(1,1))]:place(t,k)
        expect(p.locator('#grid')).to_have_text('13/19')
        wire((-2,3),(-1,3),(0,3))
        wire((2,2),(1,3),(0,3))
        wire((0,3),(0,2),(1,1))
        wire((0,0),(1,0),(1,1))
        wire((1,1),(0,1))
        expect(p.locator('#goal')).to_contain_text('Orders per minute',timeout=45000)
        print('Finished orders and unlocked splitters through browser controls',flush=True)
    p.locator('#crew').tap();p.locator('#next').tap()
    p.wait_for_url('**/#join=*')
    expect(p.locator('#presence')).to_have_text('1 online',timeout=9000)
    q=enter(p.url)
    expect(p.locator('#presence')).to_have_text('2 online',timeout=10000)
    q.touchscreen.tap(63,475)
    expect(p.locator('#parts')).to_have_text('1',timeout=10000)
    print('Co-op live count and inventory passed',flush=True)
    assert not errors,errors
    browser.close()
worker.terminate()
