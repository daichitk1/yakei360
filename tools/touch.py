import time,json
from playwright.sync_api import sync_playwright
from rt import serve
serve('/home/claude/dist',8126)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':360,'height':640},has_touch=True,is_mobile=True,locale='ja-JP',reduced_motion='reduce');pg=c.new_page();errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]));pg.route('**fonts.g**',lambda r:r.abort());pg.set_default_timeout(60000)
    pg.goto('http://127.0.0.1:8126/index.html');pg.wait_for_function('window.yakei&&yakei.LIST.length&&!yakei.busy()&&document.getElementById("load").classList.contains("out")');time.sleep(1)
    over=pg.evaluate('document.documentElement.scrollWidth-innerWidth');print('横あふれ',over)
    m0=pg.evaluate('[yakei.M.tx,yakei.M.tz]');cd=c.new_cdp_session(pg)
    def drag(x0,y0,x1,y1):
        cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x0,'y':y0}]})
        for i in range(1,6): cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x0+(x1-x0)*i/5,'y':y0+(y1-y0)*i/5}]})
        cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});time.sleep(.5)
    drag(60,430,160,470);print('地図の移動',m0,pg.evaluate('[yakei.M.tx,yakei.M.tz]'))
    pg.locator('.card').nth(1).scroll_into_view_if_needed();pg.locator('.card').nth(1).tap();pg.wait_for_function('yakei.S.spot&&!yakei.busy()');time.sleep(1.2);print('開いた場所',pg.evaluate('[yakei.S.spot,location.hash]'))
    y0=pg.evaluate('yakei.view.yaw');drag(250,330,90,330);print('見回し',y0,pg.evaluate('yakei.view.yaw'))
    f0=pg.evaluate('yakei.view.fov');cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':150,'y':300,'id':0},{'x':200,'y':300,'id':1}]})
    for i in range(1,6): cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':150-i*12,'y':300,'id':0},{'x':200+i*12,'y':300,'id':1}]})
    cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});time.sleep(.4);print('ピンチ',f0,pg.evaluate('yakei.view.fov'))
    pg.locator('#time button').nth(2).tap();time.sleep(1.5);print('時間帯',pg.evaluate('[yakei.S.time,yakei.view.tt]'))
    pg.screenshot(path='/home/claude/t0.png');pg.locator('#grab').tap();time.sleep(.8);print('案内',pg.evaluate('document.getElementById("info").classList.contains("open")'));pg.locator('.see button').nth(0).tap();time.sleep(1.5);pg.screenshot(path='/home/claude/t1.png')
    pg.go_back();pg.wait_for_function('!yakei.S.spot');time.sleep(.8);print('戻る',pg.evaluate('[yakei.S.spot,document.getElementById("map").hidden]'))
    pg.set_viewport_size({'width':740,'height':360});time.sleep(1.5);pg.screenshot(path='/home/claude/t2.png');print('エラー',errs);b.close()
