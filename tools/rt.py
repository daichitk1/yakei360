import sys,json,http.server,threading,functools,os
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
def serve(d,port):
    h=http.server.ThreadingHTTPServer(('127.0.0.1',port),functools.partial(Q,directory=d));threading.Thread(target=h.serve_forever,daemon=True).start()
if __name__=='__main__':
    shots=json.loads(sys.argv[1]);out=sys.argv[2];serve('/home/claude/app',8123)
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);pg=b.new_page(viewport={'width':1200,'height':900})
        pg.on('console',lambda m:print('C',m.text[:600]) if m.type in('error','warning') else None);pg.on('pageerror',lambda e:print('E',str(e)[:600]))
        pg.goto('http://127.0.0.1:8123/test.html');pg.wait_for_function('window.ready')
        import cv2,numpy as np;ims=[]
        for s in shots:
            r=pg.evaluate('a=>a[0]=="map"?map(...a.slice(1)):go(...a)',s);print(s,r,flush=True);im=cv2.imdecode(np.frombuffer(pg.screenshot(clip={'x':0,'y':0,'width':s[2],'height':s[3]}),np.uint8),1);ims.append(im)
        w=max(i.shape[1] for i in ims);cv2.imwrite(out,np.vstack([cv2.copyMakeBorder(i,0,4,0,w-i.shape[1],0) for i in ims]));b.close()
