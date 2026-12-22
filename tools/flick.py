import time,cv2,numpy as np
from playwright.sync_api import sync_playwright
from rt import serve
serve('/home/claude/dist',8128)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);c=b.new_context(viewport={'width':960,'height':540},reduced_motion='reduce',locale='ja-JP');pg=c.new_page();pg.set_default_timeout(200000);er=[];pg.on('pageerror',lambda e:er.append(str(e)[:300]));pg.route('**fonts.g**',lambda r:r.abort())
    pg.goto('http://127.0.0.1:8128/index.html');pg.wait_for_function('window.yakei&&yakei.LIST.length&&!yakei.busy()');pg.evaluate('(async()=>{const D=yakei.M.data.yokohama;await D.more;await D.ph})()');pg.evaluate("yakei.stop();document.querySelectorAll('#map,#load,#view').forEach(e=>e.style.display='none')")
    for nm,al,z in(('low',150,900),('heli',400,1500),('high',2600,6000)):
        F=[]
        for i in range(4):
            pg.evaluate('''([al,z,i])=>{const M=yakei.M;M.fly={x:-900+i*.75,y:al,z:z-i*.4,yaw:.55,pitch:-.25};M.fov=58;yakei.N.setTime(2);yakei.N.render(200+i/60,M);yakei.N.r.getContext().finish()}''',[al,z,i]);time.sleep(.15);F.append(cv2.imdecode(np.frombuffer(pg.screenshot(),np.uint8),0).astype(int))
        # 隣り合うコマで明るさが行ったり来たりする画素（ちらつき）の割合
        d1,d2=F[1]-F[0],F[2]-F[1];print(nm,'反転するちらつき %.2f%%'%((d1*d2<-900).mean()*100),'平均差 %.2f'%np.abs(d1).mean())
    r=pg.evaluate('''async()=>{const y=yakei;return y.N.r.info.memory}''');print(r,er)
    pg2=c.new_page();pg2.set_default_timeout(200000);pg2.on('pageerror',lambda e:er.append(str(e)[:300]));pg2.route('**fonts.g**',lambda r:r.abort());pg2.goto('http://127.0.0.1:8128/index.html');pg2.wait_for_function('window.yakei&&yakei.LIST.length&&!yakei.busy()&&document.getElementById("load").classList.contains("out")');out=[]
    for k in range(4):
        for s in('osanbashi','kishamichi'): pg2.evaluate('k=>yakei.go(k)',s)
        pg2.evaluate('yakei.leave()');pg2.evaluate('async()=>{await yakei.fly();yakei.land()}');out.append(pg2.evaluate('Object.values(yakei.N.r.info.memory)'))
    print('開閉を繰り返したときの形状/画像の数',out);pg2.evaluate("location.hash='#sky-tokyo'");pg2.wait_for_function('yakei.F.on&&yakei.S.city=="tokyo"');pg2.go_back();pg2.wait_for_function('!yakei.F.on');print('戻る ok',er);b.close()
