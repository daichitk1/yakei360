import sys,json,time,cv2,numpy as np
from playwright.sync_api import sync_playwright
from rt import serve
# 3Dだけを並べて見る: sheet.py W H cols out '[["spot",time,dyaw,dpitch,fov]]'  （0/nullは初期値）
W,H,cols,out=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4];jobs=json.loads(sys.argv[5]);hide=len(sys.argv)>6
serve('/home/claude/dist',8125)
def html(r):
    s=open('/home/claude/dist/index.html').read().replace('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js','./vendor/three.module.min.js').replace('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/','./vendor/jsm/');r.fulfill(body=s,content_type='text/html')
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);c=b.new_context(viewport={'width':W,'height':H},has_touch=W<900,is_mobile=W<900,locale='ja-JP',reduced_motion='reduce');pg=c.new_page()
    pg.on('pageerror',lambda e:print('E',str(e)[:600]));pg.on('console',lambda m:print('C',m.text[:400]) if m.type=='error' else None);pg.route('**/index.html*',html);pg.route('**fonts.g**',lambda r:r.abort());pg.goto('http://127.0.0.1:8125/index.html')
    pg.wait_for_function('window.yakei&&yakei.LIST.length&&!yakei.busy()',timeout=120000);ims=[]
    for k,t,dy,dp,fv in jobs:
        pg.evaluate('''async([k,t,dy,dp,fv,hide])=>{const y=yakei,T=['odaiba','toyosu','harumi','sakurabashi','tocho','shibuya','roppongi','tokyotower','skytree','bunkyo','ebisu','kitte','shiba','sunshine','asakusa','kachidoki','eitai','takeshiba','marunouchi','hibiya','azabudai'].includes(k)?'tokyo':'yokohama';if(y.S.city!==T){if(y.S.spot)y.leave();await y.setCity(T)}if(y.S.spot!==k)await y.go(k);y.S.time=t;y.view.tt=t;y.N.setTime(t);if(fv)y.view.fov=fv;y.view.yaw+=dy*Math.PI/180;y.view.pitch+=dp*Math.PI/180;document.getElementById('hint').hidden=true;if(hide)document.getElementById('view').style.opacity=0;y.draw(103);y.N.r.getContext().finish()}''',[k,t,dy,dp,fv,hide]);time.sleep(.15)
        ims.append(cv2.imdecode(np.frombuffer(pg.screenshot(timeout=120000),np.uint8),1))
    while len(ims)%cols: ims.append(np.zeros_like(ims[0]))
    cv2.imwrite(out,np.vstack([np.hstack(ims[i:i+cols]) for i in range(0,len(ims),cols)]));b.close()
