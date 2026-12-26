"""#2, #5: count actual Three.js dispose events on the mobile distribution build."""
import argparse
import json
import os
import time
from pathlib import Path

from rt import serve, sync_playwright

# Keep Three's program setup, buffer uploads and disposal paths, but skip
# rasterizing the entire city for each cycle on software GL. Not an FPS test.
NO_RASTER = """
for (const name of ['drawArrays', 'drawArraysInstanced', 'drawElements', 'drawElementsInstanced']) {
  const gl = WebGL2RenderingContext.prototype, draw = gl[name];
  gl[name] = function (...args) {
    args[name.startsWith('drawArrays') ? 2 : 1] = 0;
    return draw.apply(this, args);
  };
}
"""

# Observe the objects reached from the rendered graph, including the shared
# clock map on the two faces of the Yokohama Ferris wheel.
SWITCH = """async () => {
  const {S, N, M, go, leave, setCity, draw} = window.yakei;
  const city = S.city, data = M.data[city], key = city === 'yokohama' ? 'osanbashi' : 'asakusa';
  const next = city === 'yokohama' ? 'tokyo' : 'yokohama';
  await go(key);
  if (S.spot !== key || !M.small) throw Error('mobile spot load failed: ' + key);

  const shared = new Set([N.treeTex, N.refl, N.refl.texture, M._g, data.T.tF.value, data.T.tS.value]);
  for (const uniform of Object.values(N.u)) if (uniform.value?.isTexture) shared.add(uniform.value);
  function watch(root) {
    const counts = new Map(), clock = [];
    function add(resource) {
      if (!resource || counts.has(resource)) return;
      counts.set(resource, 0);
      resource.addEventListener('dispose', count);
    }
    function count({target}) { counts.set(target, counts.get(target) + 1); }
    shared.forEach(add);
    root.traverse(({geometry, material}) => {
      add(geometry);
      if (!material) return;
      add(material);
      if (material.map) {
        add(material.map);
        clock.push(material);
      }
      for (const {value} of Object.values(material.uniforms || {})) if (value?.isTexture) add(value);
    });
    return () => {
      const errors = {};
      for (const [resource, n] of counts) {
        resource.removeEventListener('dispose', count);
        if (n === (shared.has(resource) ? 0 : 1)) continue;
        const type = resource.isTexture ? 'texture' : resource.type || 'target';
        const k = (shared.has(resource) ? 'shared ' : '') + type + ' x' + n;
        errors[k] = (errors[k] || 0) + 1;
      }
      return {errors, clock: clock.map(m => [counts.get(m), counts.get(m.map)])};
    };
  }
  const spot = watch(N.group), ground = N.ground;
  await leave();
  N.clear(); // A second clear must do nothing.
  const stale = ['group', 'ground', 'gm', 'reflG', 'lm', 'fore', 'carPts'].filter(k => N[k]);
  const list = N.r.renderLists.get(N.scene, 0);
  if (list.opaque.some(({object}) => object?.parent === ground)) stale.push('renderLists');
  const result = {city, key, stale, spot: spot()};
  draw(0);
  result.memory = {...N.r.info.memory, programs: N.r.info.programs.length};
  const map = watch(data.S);
  await setCity(next);
  if (S.city !== next || M.data[city] || S.spot) throw Error('mobile city switch failed');
  M.drop(city); // An already dropped city is harmless.
  result.map = map();
  return result;
}"""


def check(args):
    serve(args.build, args.port)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=[
            '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
        ])
        page = browser.new_page(viewport={'width': 375, 'height': 812}, has_touch=True,
                                is_mobile=True, reduced_motion='reduce', locale='ja-JP',
                                device_scale_factor=1 if args.render else 0.1)
        page.set_default_timeout(120000)
        page.route('**fonts.g**', lambda r: r.abort())
        if not args.render:
            page.add_init_script(NO_RASTER)
        errors = []
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.add_init_script("localStorage.setItem('yakei.q','2')")
        page.goto(f'http://127.0.0.1:{args.port}/')
        page.wait_for_function('window.yakei?.fz && !yakei.busy()')
        page.evaluate('() => window.yakei.fz')
        cdp = page.context.new_cdp_session(page)
        rows = []
        start = time.monotonic()
        switches = 2 * args.rounds
        for i in range(switches):
            due = start + args.minutes * 60 * i / (switches - 1)
            if due > time.monotonic():
                page.wait_for_timeout((due - time.monotonic()) * 1000)
            row = page.evaluate(SWITCH)
            # The renderer counters refer to the departing city. Sample V8
            # separately, after switching to the next city and collecting GC.
            cdp.send('HeapProfiler.collectGarbage')
            row['heapAfterSwitch'] = cdp.send('Runtime.getHeapUsage')
            row['elapsed'] = time.monotonic() - start
            print(json.dumps(row), flush=True)
            rows.append(row)
        browser.close()
    for row in rows:
        for part in ('spot', 'map'):
            if row[part]['errors'] or row['stale']:
                errors.append(str(row))
                break
        if row['city'] == 'yokohama' and row['map']['clock'] != [[1, 1], [1, 1]]:
            errors.append('clock or clock materials not released exactly once')
    for city in ('yokohama', 'tokyo'):
        counts = [row['memory']['textures'] for row in rows if row['city'] == city]
        if len(set(counts[1:])) > 1:
            errors.append(f'{city} textures not stable after warm-up: {counts}')
    if errors:
        raise SystemExit(f'{len(errors)} failures, first: {errors[0]}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('build', nargs='?', default=Path(__file__).resolve().parents[1] / 'dist')
    parser.add_argument('--port', type=int, default=8149)
    parser.add_argument('--rounds', type=int, default=10, choices=range(1, 101))
    parser.add_argument('--minutes', type=int, default=0, help='spread switches over at least this duration')
    parser.add_argument('--render', action='store_true', help='also rasterize at full size')
    check(parser.parse_args())
