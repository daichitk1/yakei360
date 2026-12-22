import sys,json,time
from playwright.sync_api import sync_playwright
from rt import serve
# 使い方: ui.py W H out.png [js手順...]  ローカルのthreeへ差し替えて表示。描画ループは動かさず必要な時だけ描く
W,H,out=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3];steps=sys.argv[4:]
serve('/home/claude/dist',8124)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':W,'height':H},has_touch=W<900,is_mobile=W<900,device_scale_factor=1,locale='ja-JP',reduced_motion='reduce')
    pg=c.new_page();pg.on('console',lambda m:print('C',m.text[:400]) if m.type in('error','warning') and 'GPU stall' not in m.text else None);pg.on('pageerror',lambda e:print('E',str(e)[:600]))
    def html(r):
        s=open('/home/claude/dist/index.html').read().replace('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js','./vendor/three.module.min.js').replace('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/','./vendor/jsm/')
        r.fulfill(body=s,content_type='text/html')
    pg.route('**/index.html*',html);pg.route('**fonts.g**',lambda r:r.abort())
    pg.goto('http://127.0.0.1:8124/index.html');n=0
    pg.wait_for_function('window.yakei&&yakei.LIST.length&&!yakei.busy()&&document.getElementById("load").classList.contains("out")',timeout=120000);time.sleep(.8)
    for s in steps or ['1']:
        t=time.time();r=pg.evaluate('async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));'+('return '+s if ';' not in s else s)+'}');print(repr(r)[:3000],round(time.time()-t,1),flush=True);time.sleep(.9);pg.screenshot(path=out.replace('.png',f'{n}.png'),timeout=120000);n+=1
    b.close()
