"""配布ビルドをローカルで開き、タッチ操作と画質設定を確認する。"""
import os
import sys
from playwright.sync_api import sync_playwright


def check_map(page):
    for width, height in [(375, 812), (390, 844)]:
        page.set_viewport_size({"width": width, "height": height})
        for _ in range(2):
            sizes = page.locator("#city button, #lang").evaluate_all(
                "items => items.map(button => button.getBoundingClientRect().toJSON())"
            )
            assert len(sizes) == 3
            for box in sizes:
                assert min(box["width"], box["height"]) >= 44, box
                assert 0 <= box["left"] < box["right"] <= width, box
            page.tap("#lang")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.getenv("CHROMIUM"),
        args=["--enable-unsafe-swiftshader"],
    )
    page = browser.new_page(locale="ja-JP", has_touch=True, is_mobile=True,
                            viewport={"width": 375, "height": 812}, device_scale_factor=1)
    page.set_default_timeout(120000)
    page.add_init_script("localStorage.setItem('yakei.q', '2')")
    page.goto("http://127.0.0.1:" + (sys.argv[1] if len(sys.argv) > 1 else "8000"))
    page.wait_for_selector(".card")
    check_map(page)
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
    browser.close()
