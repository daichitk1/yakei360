"""配布ビルドをローカルで開き、タッチ操作と画質設定を確認する。"""
import os
import sys
from playwright.sync_api import sync_playwright


def check_map(page, sizes, switch_language):
    for width, height in sizes:
        page.set_viewport_size({"width": width, "height": height})
        for lang in ("ja", "en"):
            label = (width, height, lang)
            assert page.locator("html").get_attribute("lang") == lang, label
            assert page.locator("#city").bounding_box()["height"] == 48, label
            bar = page.locator("#bar").bounding_box()
            boxes = page.locator("#city button, #lang, #about-b").evaluate_all("""
                buttons => buttons.map(button => {
                    const r = button.getBoundingClientRect();
                    const center = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
                    return {...r.toJSON(), reachable: button.contains(center)};
                })
            """)
            print(label, [(b["width"], b["height"]) for b in boxes], flush=True)
            assert len(boxes) == 4, label
            for box in boxes:
                assert min(box["width"], box["height"]) >= 44, (label, box)
                assert bar["x"] <= box["left"] < box["right"] <= min(width, bar["x"] + bar["width"]), (label, box)
                assert 0 <= box["top"] < box["bottom"] <= height, (label, box)
                assert box["reachable"], (label, box)
            switch_language("#lang")


def open_map(browser, width, height, mobile):
    page = browser.new_page(locale="ja-JP", has_touch=mobile, is_mobile=mobile,
                            viewport={"width": width, "height": height}, device_scale_factor=1)
    page.set_default_timeout(240000)
    if os.getenv("SKIP_RENDER") == "1":
        # On CPU-only hosts, preserve actual gestures, loading and resize,
        # but leave pixel checks to the separate distribution benchmark.
        page.add_init_script("""Object.defineProperty(window, 'yakei', {
          configurable: true,
          set(app) {
            Object.defineProperty(window, 'yakei', {value: app});
            app.N.render = function(time, map) {
              if (map) {
                map.w = this.w;
                map.h = this.h;
                if (map.fly) map.placeFly(this.w, this.h);
                else map.place(this.w, this.h);
              }
            };
          }
        });""")
    page.route("https://**/*", lambda route: route.abort())
    page.add_init_script("localStorage.setItem('yakei.q', '2')")
    page.goto("http://127.0.0.1:" + (sys.argv[1] if len(sys.argv) > 1 else "8000"))
    page.wait_for_selector("#load.out", state="attached")
    page.wait_for_selector(".card")
    return page


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.getenv("CHROMIUM"),
        args=["--enable-unsafe-swiftshader"],
    )
    page = open_map(browser, 375, 812, mobile=True)
    check_map(page, [(375, 812), (812, 375), (390, 844)], page.tap)
    assert page.evaluate("[yakei.N.dpr, yakei.M.q]") == [.8, .5]
    card = page.locator(".card").first
    key = card.get_attribute("data-k")
    card.tap()
    page.wait_for_function("key => location.hash === '#' + key && !yakei.busy()", arg=key)
    page.go_back()
    page.wait_for_function("!yakei.S.spot && !yakei.busy()")
    assert page.evaluate("yakei.N.ground === null && yakei.N.lm === null")
    page.tap("#sky-b")
    page.wait_for_function("yakei.F.on")
    for expected in [[1, .62], [1, 1.35], [.8, .5]]:
        page.tap("#f-q")
        assert page.evaluate("[yakei.N.dpr, yakei.M.q]") == expected
    page.tap("#f-back")
    page.wait_for_selector(".card")
    page.close()
    desktop = open_map(browser, 1440, 900, mobile=False)
    check_map(desktop, [(1440, 900)], desktop.click)
    browser.close()
