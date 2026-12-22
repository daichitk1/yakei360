import time,cv2,numpy as np
from playwright.sync_api import sync_playwright
from rt import serve
serve('/home/claude/dist',8133)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);c=b.new_context(viewport={'width':390,'height':780},has_touch=True,is_mobile=True,device_scale_factor=1,locale='ja-JP');er=[]
    def new():
        pg=c.new_page();pg.set_default_timeout(150000);pg.on('pageerror',lambda e:er.append(str(e)[:300]));pg.on('console',lambda m:er.append(m.text[:300]) if m.type=='error' and 'ERR_FAILED' not in m.text else None);pg.route('**fonts.g**',lambda r:r.abort());return pg
    U='http://127.0.0.1:8133/index.html';ok='window.yakei&&yakei.S.city=="tokyo"&&!yakei.busy()&&document.getElementById("load").classList.contains("out")';im=[]
    def shot(): im.append(cv2.imdecode(np.frombuffer(pg.screenshot(timeout=150000),np.uint8),1))
    pg=new();pg.goto(U);pg.wait_for_function('window.yakei&&!yakei.busy()&&yakei.LIST.length');pg.get_by_role('button',name='東京',exact=True).tap();pg.wait_for_function(ok);time.sleep(3);shot();print('タップで東京 ok')
    pg.locator('#sky-b').tap();pg.wait_for_function('yakei.F.on');pg.evaluate('(async()=>{const D=yakei.M.data.tokyo;await D.more;await D.ph})()');time.sleep(4);shot()
    pg.evaluate("yakei.land()");time.sleep(1);pg.evaluate("yakei.go('shibuya')");pg.wait_for_function('yakei.S.spot&&!yakei.busy()');time.sleep(3);shot();pg.evaluate("yakei.leave()");time.sleep(1)
    for i in range(3):
        for k,j in(('横浜','yokohama'),('東京','tokyo')): pg.get_by_role('button',name=k,exact=True).tap();pg.wait_for_function(ok.replace('tokyo',j));time.sleep(.4)
    print('行き来3回 ok',pg.evaluate('Object.keys(yakei.M.data)'));pg.close()
    # 読み込み中に押しても効くか
    pg=new();pg.goto(U);pg.wait_for_function('window.yakei&&yakei.N');pg.evaluate("yakei.setCity('yokohama');yakei.setCity('tokyo')");pg.wait_for_function(ok);print('読み込み中のタップ ok');pg.evaluate("localStorage.setItem('yakei.open','1')")
    pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('yakei.open','1')}");pg.goto(U+'#sky-tokyo');pg.reload();pg.wait_for_function('window.yakei&&yakei.F.on');print('落ちた後は軽い表示',pg.evaluate('yakei.M.lite'),er);time.sleep(3);shot();cv2.imwrite('a.png',np.hstack(im));b.close()
