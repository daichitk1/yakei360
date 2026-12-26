"""Local distribution benchmark. The render hook counts completed Night.render calls."""
import argparse
import hashlib
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from rt import serve

FLAGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
         '--ignore-gpu-blocklist', '--enable-precise-memory-info']
READY = 'window.yakei && yakei.LIST.length && !yakei.busy() && document.querySelector("#load.out")'
HOOK = """
Date.now = () => Date.UTC(2026,11,26,10);
let seed=42;
Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
window.logRun = {frames:[], sizes:[], images:[], phases:[], vitals:{}};
window.phase = name => logRun.phases.push([name,performance.now()]);
phase('load');
for(const type of ['largest-contentful-paint','layout-shift']){
  new PerformanceObserver(list=>{
    for(const e of list.getEntries()){
      if(type==='largest-contentful-paint') logRun.vitals.lcp=e.startTime;
      else if(!e.hadRecentInput) logRun.vitals.shiftSum=(logRun.vitals.shiftSum||0)+e.value;
    }
  }).observe({type,buffered:true});
}
const bitmap=window.createImageBitmap;
window.createImageBitmap=async(...args)=>{
  const start=performance.now(), result=await bitmap(...args);
  logRun.images.push([start,performance.now()-start,result.width,result.height]);
  return result;
};
Object.defineProperty(window,'yakei',{configurable:true,set(app){
  Object.defineProperty(window,'yakei',{value:app});
  const n=app.N, render=n.render, size=n.size;
  n.render=function(time,map){
    const start=performance.now();
    render.call(this,window.freezeTime ?? time,map);
    logRun.frames.push([performance.now(),performance.now()-start,n.dpr,app.M.q,
      app.S.spot || (app.F.on?'flight':'map'),this.r.info.memory.geometries,
      this.r.info.memory.textures]);
  };
  n.size=function(...args){
    const start=performance.now();
    size.apply(this,args);
    logRun.sizes.push([start,performance.now()-start,...args]);
  };
}});
new MutationObserver(()=>{
  if(!logRun.ready && document.querySelector('#load.out')) logRun.ready=performance.now();
}).observe(document,{attributes:true,subtree:true,attributeFilter:['class']});
addEventListener('click',e=>{
  if(e.target.closest('.card')) phase('tap');
},true);
"""


def launch(p):
    return p.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=FLAGS)


def run(browser, out, mode, seconds, port):
    page = browser.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=1,
                            has_touch=True, is_mobile=True, locale='ja-JP')
    page.set_default_timeout(240000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**fonts.g**', lambda r: r.abort())
    page.add_init_script(f"localStorage.setItem('yakei.q','{mode}');" + HOOK)
    page.goto(f'http://127.0.0.1:{port}/')
    page.wait_for_function(READY)
    js = page.evaluate
    js("""()=>{
        const gl=yakei.N.r.getContext();
        logRun.gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
        logRun.ranks={};
        for(const k of ['photo','tour','date']){
          document.querySelector('#mode [data-k='+k+']').click();
          logRun.ranks[k]=yakei.LIST.map(o=>[o.k,o.sc]);
        }
        document.querySelector('#about-b').click();
        logRun.credits=document.querySelector('#about').innerText;
        document.querySelector('#about').close();
    }""")
    page.screenshot(path=str(out)+'-map.png')
    card = page.locator('.card[data-k=osanbashi]')
    for state in ('cold', 'warm'):
        card.tap()
        page.wait_for_function("yakei.S.spot==='osanbashi'&&!yakei.busy()")
        js("""s=>{
          const {yaw,pitch,fov}=yakei.view;
          logRun[s]={yaw,pitch,fov,hash:location.hash,time:yakei.S.time};
          phase(s);
        }""", state)
        if state == 'cold':
            page.wait_for_timeout(700)
            js('window.freezeTime=120;yakei.draw(120)')
            page.screenshot(path=str(out)+'-spot.png')
            js('delete window.freezeTime')
            page.go_back()
            page.wait_for_function(READY+' && !yakei.S.spot')
    # Real pointer capture, then repeatable sweeps over the same area.
    page.mouse.move(300, 380)
    page.mouse.down()
    js("""ms=>new Promise(resolve=>{
      phase('look');
      const start=performance.now();
      function move(){
        const t=performance.now()-start;
        document.querySelector('#gl').dispatchEvent(new PointerEvent('pointermove',
          {pointerId:1,clientX:195+105*Math.cos(t*Math.PI/1200),clientY:380}));
        if(t<ms) requestAnimationFrame(move);
        else {
          logRun.endYaw=yakei.view.yaw;
          setTimeout(resolve,160);
        }
      }
      move();
    })""", seconds * 1000)
    page.mouse.up()
    js("phase('idle')")
    page.wait_for_timeout(3000)
    page.mouse.move(300, 380)
    page.mouse.down()
    js("phase('resume')")
    page.mouse.move(100, 380)
    page.wait_for_timeout(500)
    page.mouse.up()
    js("phase('return');yakei.leave()")
    page.wait_for_function(READY+' && !yakei.S.spot')
    js("phase('takeoff');yakei.fly()")
    page.wait_for_function("yakei.F.on&&!yakei.busy()")
    js("phase('fly')")
    page.wait_for_timeout(seconds * 2000)
    js("phase('land');yakei.land()")
    page.wait_for_timeout(2000)
    data = js("""()=>{
        phase('end');
        logRun.resources=performance.getEntriesByType('resource')
          .filter(e=>e.name.startsWith(location.origin))
          .map(e=>[new URL(e.name).pathname,e.startTime,e.duration,e.transferSize]);
        logRun.final=[location.hash,yakei.S.city,yakei.S.spot,yakei.F.on,yakei.busy()];
        return logRun;
    }""")
    data.update(errors=errors, browser=browser.version, mode=mode)
    page.close()
    return data


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('dist', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--seconds', type=int, default=30)
    parser.add_argument('--runs', type=int, default=3)
    parser.add_argument('--port', type=int, default=8136)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    serve(str(args.dist), args.port)
    build = hashlib.sha256((args.dist / 'app.js').read_bytes()).hexdigest()
    with sync_playwright() as p:
        for i in range(args.runs):
            for mode in [0, 2]:
                out = args.output / f'{mode}-{i}'
                print(out, flush=True)
                b = launch(p)
                data = run(b, out, mode, args.seconds, args.port)
                data.update(build=build)
                out.with_suffix('.json').write_text(json.dumps(data, ensure_ascii=False))
                b.close()
                assert not data['errors'] and data['endYaw'] != data['warm']['yaw'], data['errors']
