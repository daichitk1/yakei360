import sys,time,json
from playwright.sync_api import sync_playwright
from rt import serve
serve('/home/claude/'+(sys.argv[1] if len(sys.argv)>1 else 'dist'),8131)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);c=b.new_context(viewport={'width':390,'height':780},has_touch=True,is_mobile=True,device_scale_factor=3,locale='ja-JP');pg=c.new_page();pg.set_default_timeout(200000);pg.on('pageerror',lambda e:print('E',str(e)[:400]));pg.route('**fonts.g**',lambda r:r.abort())
    pg.add_init_script('''window.__t={b:0,p:0,live:new Map()};const P=WebGL2RenderingContext.prototype;let cur=null;const bt=P.bindTexture;P.bindTexture=function(t,x){if(t===3553)this.__c=x;return bt.call(this,t,x)};
      const sz=(g,w,h,m,f)=>{if(g.__c)__t.live.set(g.__c,w*h*(f===34842?8:f===34836?16:4)*(m>1?1.333:1))};const ts=P.texStorage2D;P.texStorage2D=function(t,l,f,w,h){sz(this,w,h,l,f);return ts.apply(this,arguments)};const ti=P.texImage2D;P.texImage2D=function(...a){if(a.length>=9&&a[1]===0)sz(this,a[3],a[4],1,a[2]);return ti.apply(this,a)};
      const dt=P.deleteTexture;P.deleteTexture=function(x){__t.live.delete(x);return dt.call(this,x)};
      const bb=P.bindBuffer;P.bindBuffer=function(t,x){this['__b'+t]=x;return bb.call(this,t,x)};window.__bl=new Map();const bd=P.bufferData;P.bufferData=function(t,d,...r){const x=this['__b'+t];if(x)__bl.set(x,typeof d==='number'?d:d.byteLength);return bd.call(this,t,d,...r)};const db=P.deleteBuffer;P.deleteBuffer=function(x){__bl.delete(x);return db.call(this,x)};
      const ci=window.createImageBitmap;window.__bm=new Set();window.createImageBitmap=async(...a)=>{const m=await ci(...a);const n=m.width*m.height*4;m.__n=n;__bm.add(m);return m};const cl=ImageBitmap.prototype.close;ImageBitmap.prototype.close=function(){__bm.delete(this);return cl.call(this)};
      window.__tri=0;for(const k of ['drawElementsInstanced','drawElements','drawArrays'])((o)=>P[k]=function(...a){__tri+=k==='drawArrays'?0:a[1]/3*(k==='drawElementsInstanced'?a[4]:1);return o.apply(this,a)})(P[k]);
      window.mem_=()=>({'画像MB':Math.round([...__t.live.values()].reduce((a,b)=>a+b,0)/1e6),'形MB':Math.round([...__bl.values()].reduce((a,b)=>a+b,0)/1e6),'展開画像MB':Math.round([...__bm].reduce((a,m)=>a+m.__n,0)/1e6)})''')
    pg.goto('http://127.0.0.1:8131/index.html');pg.wait_for_function('window.yakei&&yakei.LIST.length&&!yakei.busy()');
    M=lambda n:print(n,pg.evaluate('mem_()'),'JS',pg.evaluate('Math.round(performance.memory.usedJSHeapSize/1e6)'),flush=True)
    J=lambda s:pg.evaluate('async()=>{const t0=performance.now();'+s+';return Math.round(performance.now()-t0)}')
    w='const D=yakei.M.data[yakei.S.city];await D.more;await D.ph;'
    J(w+'yakei.draw(1);yakei.N.r.getContext().finish()');M('横浜の地図')
    print('東京へ ms',J("await yakei.setCity('tokyo');"));J(w+'yakei.draw(1);yakei.N.r.getContext().finish()');M('東京の地図')
    for a in (0,1,2,3):
        J("if(!yakei.F.on)await yakei.fly();%s;document.querySelector('#f-alt [data-k=\"%d\"]').click();for(let i=0;i<200;i++)yakei.flyStep(.06);yakei.draw(1);yakei.N.r.getContext().finish()"%(w,a));print('高度',a,'面(万)',pg.evaluate('(yakei.draw(1),__tri=0,yakei.draw(1),Math.round(__tri/1e4))'),flush=True)
    M('東京の飛行');J("yakei.land();await new Promise(r=>setTimeout(r,200));await yakei.setCity('yokohama');"+w+'yakei.draw(1)');M('横浜へ戻る');b.close()
