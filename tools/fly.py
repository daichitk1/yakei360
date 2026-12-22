import sys,json,time,cv2,numpy as np
from playwright.sync_api import sync_playwright
from rt import serve
# fly.py W H cols out '[["tokyo",x,y,z,yawdeg,pitchdeg,fov,time]]'
W,H,cols,out=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4];jobs=json.loads(sys.argv[5]);serve('/home/claude/dist',8127);T0=time.time()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);c=b.new_context(viewport={'width':W,'height':H},locale='ja-JP',reduced_motion='reduce');pg=c.new_page();pg.set_default_timeout(280000)
    pg.on('pageerror',lambda e:print('E',str(e)[:900]));pg.on('console',lambda m:print('C',m.text[:1500]) if m.type in('error','warning') and 'GPU stall' not in m.text and 'ERR_FAILED' not in m.text else None);pg.route('**fonts.g**',lambda r:r.abort())
    pg.goto('http://127.0.0.1:8127/index.html');pg.wait_for_function('window.yakei&&yakei.LIST.length&&!yakei.busy()');print('ready',round(time.time()-T0,1),flush=True);ims=[]
    pg.evaluate("yakei.stop();document.querySelectorAll('#map,#load,#view').forEach(e=>e.style.display='none')")
    for ct,x,y,z,yw,pt,fv,t in jobs:
        s=time.time();r=pg.evaluate('''async([ct,x,y,z,yw,pt,fv,t])=>{const k=yakei,M=k.M;if(M.city!==ct)await M.open(ct);await M.data[ct].more;await M.data[ct].ph;await k.fz;M.fly={x,y,z,yaw:yw*Math.PI/180,pitch:pt*Math.PI/180};M.fov=fv;k.N.setTime(t);for(let q=0;q<30;q++)M.frame(k.N);k.N.render(137,M);k.N.r.getContext().finish();const i=k.N.r.info;return [M.height(x,z)]}''',[ct,x,y,z,yw,pt,fv,t]);time.sleep(.2)
        ims.append(cv2.imdecode(np.frombuffer(pg.screenshot(),np.uint8),1));print(ct,x,y,z,r,round(time.time()-s,1),flush=True)
    while len(ims)%cols: ims.append(np.zeros_like(ims[0]))
    cv2.imwrite(out,np.vstack([np.hstack(ims[i:i+cols]) for i in range(0,len(ims),cols)]),[cv2.IMWRITE_JPEG_QUALITY,92]);b.close()
