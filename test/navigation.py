"""Run after npm run build with Python Playwright and Chromium installed."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from shutil import which
from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            pass  # Navigating away aborts active downloads.

    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory='dist'))
Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'), args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(reduced_motion='reduce', viewport={'width': 400, 'height': 300})
    page.set_default_timeout(180000)
    page.route('https://**/*', lambda route: route.abort())
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script("""
      const original = window.fetch;
      const stub = setInterval(() => { if (window.yakei?.N) { yakei.N.render = () => {}; clearInterval(stub); } }, 1);
      window.hits = {};
      window.fetch = async (url, options) => {
        hits[url] = (hits[url] || 0) + 1;
        if (url === 'data/sky-tokyo-a.json' && hits[url] === 1 && location.hash !== '#asakusa') {
          const response = await original(url);
          await new Promise(resolve => window.releaseCity = resolve);
          return response;
        }
        if (url === 'data/kitte.json' && hits[url] === 1) return new Response('', {status: 503});
        if (url === 'data/asakusa.json') await new Promise(resolve => window.releaseSpot = resolve);
        if (url === 'data/akarenga.json') await new Promise(resolve => window.release = resolve);
        if (url === 'data/sky-far.json' && location.search && !window.failed) {
          window.failed = true;
          return new Response('', {status: 503});
        }
        return original(url, options);
      };
    """)
    page.goto(url)
    page.wait_for_function('window.yakei?.LIST.length && !yakei.busy()')
    page.evaluate("location.hash = 'akarenga'")
    page.wait_for_function('!!window.release')
    page.evaluate('history.back()')
    page.wait_for_function("location.hash === ''")
    page.evaluate('release()')
    page.wait_for_function('!yakei.busy()')
    back = page.evaluate("[yakei.S.spot, location.hash, load.classList.contains('out')]")
    print('back', back, flush=True)
    page.evaluate("() => {yakei.leave(); yakei.fly(); yakei.land()}")
    page.wait_for_function('!yakei.busy()')
    flight = page.evaluate('[yakei.F.on, location.hash, map.style.opacity]')
    print('flight', flight, flush=True)
    page.evaluate("yakei.land()")
    page.emulate_media(reduced_motion='no-preference')
    page.goto(url)
    page.wait_for_function('window.yakei?.LIST.length && !yakei.busy()')
    for key in ['osanbashi', 'sky-yokohama', 'sky-tokyo']:
        page.evaluate("key => location.hash = key", key)
        page.wait_for_function('yakei.busy()')
        if key == 'sky-tokyo':
            page.wait_for_function('!!window.releaseCity')
        page.evaluate('history.back()')
        page.wait_for_function("location.hash === ''")
        if key == 'sky-tokyo':
            page.evaluate('releaseCity()')
        page.wait_for_timeout(850)
        state = page.evaluate("[yakei.busy(), yakei.S.spot, yakei.F.on, map.hidden, map.style.opacity, load.classList.contains('out'), yakei.M.city]")
        print(key, 'back', state, flush=True)
        assert state == [False, None, False, False, '', True, 'yokohama']
    page.evaluate('history.forward()')
    page.wait_for_function("location.hash === '#sky-tokyo' && yakei.busy()")
    page.evaluate("location.hash = 'osanbashi'")
    page.wait_for_function("location.hash === '#osanbashi' && yakei.busy()")
    page.evaluate("location.hash = 'sky-yokohama'")
    page.wait_for_function("yakei.F.on && !yakei.busy()")
    page.wait_for_timeout(800)
    assert page.evaluate("[location.hash, yakei.S.spot, yakei.M.city, yakei.F.on]") == ['#sky-yokohama', None, 'yokohama', True]
    page.emulate_media(reduced_motion='reduce')
    page.goto(url)
    page.wait_for_function('window.yakei?.LIST.length && !yakei.busy()')
    # Tokyo is already visible when the user goes back during the spot fetch.
    page.evaluate("yakei.setCity('yokohama')")
    page.evaluate("location.hash = 'asakusa'")
    page.wait_for_function("!!window.releaseSpot && yakei.M.city === 'tokyo'")
    page.go_back()
    page.evaluate('releaseSpot()')
    page.wait_for_function("!location.hash && !yakei.busy()")
    assert page.evaluate("[yakei.M.city, yakei.S.city, yakei.S.spot]") == ['yokohama', 'yokohama', None]
    print('back after city change OK', flush=True)

    # Exercise the real click handler, which must create history before fetch finishes.
    page.evaluate("document.querySelector('.card[data-k=akarenga]').click()")
    page.wait_for_function("!!window.release")
    assert page.evaluate("location.hash") == '#akarenga'
    page.go_back()
    page.evaluate("release()")
    page.wait_for_function("!location.hash && !yakei.busy()")
    assert page.evaluate("!yakei.S.spot && !map.hidden")
    page.goto(url)
    page.wait_for_function('window.yakei?.LIST.length && !yakei.busy()')
    # Complete a superseded Tokyo request even though its fetch ignored abort.
    page.evaluate("() => { window.old = yakei.setCity('tokyo') }")
    page.wait_for_function('!!window.releaseCity')
    page.evaluate("yakei.setCity('yokohama')")
    assert page.evaluate("!yakei.busy() && load.classList.contains('out')")
    page.evaluate("() => { releaseCity(); return window.old }")
    city = page.evaluate('[yakei.S.city, yakei.M.city, yakei.busy()]')
    print('city', city, flush=True)
    page.evaluate("yakei.setCity('tokyo')")
    page.evaluate("Promise.all(Object.values(yakei.M.data).flatMap(d => [d.more, d.ph])).then(() => null)")
    sizes = page.evaluate("Object.values(yakei.M.data).map(d => d.bytes)")
    print('cities', sizes, flush=True)
    page.evaluate("async () => { for (const k of ['skytree', 'sunshine', 'sunshine', 'skytree']) await yakei.go(k) }")
    hits = page.evaluate("[hits['data/skytree.json'], hits['data/sunshine.json'], yakei.S.spot]")
    print('spot requests', hits, flush=True)
    page.evaluate("yakei.go('kitte')")
    assert page.evaluate("!yakei.busy() && !document.getElementById('l-r').hidden && yakei.S.spot === 'skytree'")
    page.evaluate("document.getElementById('l-r').click()")
    page.wait_for_function("!yakei.busy() && yakei.S.spot === 'kitte'")
    assert page.evaluate("load.classList.contains('out') && hits['data/kitte.json'] === 2")
    page.evaluate("yakei.leave()")
    page.evaluate("""() => {
      const near = yakei.M.near;
      yakei.M.near = () => { yakei.M.near = near; throw Error('navigation test') };
      return yakei.fly();
    }""")
    assert page.evaluate("!yakei.busy() && !document.getElementById('l-r').hidden && !map.style.opacity")
    page.evaluate("document.getElementById('l-r').click()")
    page.wait_for_function("yakei.F.on && !yakei.busy()")
    page.goto(url + '?fail#sky-yokohama')
    page.wait_for_function("!document.getElementById('l-r').hidden")
    page.evaluate("document.getElementById('l-r').click()")
    page.wait_for_function("!yakei.busy() && (yakei.F.on || !document.getElementById('l-r').hidden)")
    retry = page.evaluate("[yakei.F.on, load.classList.contains('out'), document.getElementById('l-r').hidden]")
    print('retry', retry, 'errors', errors, flush=True)

    # Step the actual frame loop with synthetic intervals. Only the renderer
    # is stubbed. A late canvas resize would erase the frame we just drew.
    page.evaluate("yakei.land()")
    page.evaluate("yakei.fly()")
    page.wait_for_function("yakei.F.on && !yakei.busy()")
    page.evaluate("""() => {
      const request = window.requestAnimationFrame;
      window.restoreFrames = () => { window.requestAnimationFrame = request; };
      window.requestAnimationFrame = callback => { window.nextFrame = callback; };
    }""")
    page.wait_for_function("!!window.nextFrame", polling=50)
    sequence = page.evaluate("""() => {
      const {N, M, F} = yakei, events = [];
      let now = performance.now();
      N.size = (w,h,dpr) => { events.push('size'); N.dpr = dpr; };
      N.render = () => events.push('render');
      const step = dt => { events.length = 0; nextFrame(now += dt); };
      let resize;
      for(let i=0; i<15; i++){
        step(40);
        if(events.includes('size')) resize = [...events];
      }
      const low = [N.dpr, M.q];
      for(let i=0; i<482; i++) step(16);
      const distance = F.s;
      const hide = hidden => {
        Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
        document.dispatchEvent(new Event('visibilitychange'));
      };
      hide(true);
      step(5000);
      hide(false);
      step(16);
      const resumed = F.s === distance;
      delete document.hidden;
      restoreFrames();
      return [resize,low,[N.dpr,M.q],resumed];
    }""")
    print('controlled frames', sequence, flush=True)
    assert sequence == [['size', 'render'], [.8, .88], [1, 1], True]

    # Inject a loss event while a visit is pending. A history change must not
    # hide the only way to reload after the graphics context was lost.
    page.goto(url)
    page.wait_for_function('window.yakei?.LIST.length && !yakei.busy()')
    page.evaluate("() => { window.visit = yakei.go('akarenga'); }")
    page.wait_for_function('!!window.release')
    page.evaluate('''async () => {
        document.querySelector('#gl').dispatchEvent(new Event('webglcontextlost', {cancelable:true}));
        release();
        await visit;
    }''')
    page.go_back()
    page.wait_for_function('!location.hash')
    assert page.evaluate("!yakei.S.spot && !load.classList.contains('out') && !document.getElementById('l-r').hidden")
    page.evaluate("localStorage.setItem('yakei.q', '2')")
    with page.expect_navigation():
        page.locator('#l-r').click()
    page.wait_for_function("window.yakei?.LIST.length && !yakei.busy()")
    assert page.evaluate("yakei.M.lite && yakei.N.dpr === .8 && yakei.M.q === .5")
    page.reload()
    page.wait_for_function("window.yakei?.LIST.length && !yakei.busy()")
    assert page.evaluate("!yakei.M.lite && yakei.N.dpr === .8 && yakei.M.q === .5")
    print('context loss, lightweight retry and normal reload OK', flush=True)
    browser.close()
    assert back == [None, '', True] and flight == [False, '', ''] and retry == [True]*3 and not errors
    assert city == ['yokohama', 'yokohama', False]
    assert len(sizes) == 2 and 0 < sum(sizes) <= 32 * 1024 ** 2
    assert hits == [1, 1, 'skytree']
